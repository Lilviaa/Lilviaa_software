import secrets
import time
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
from typing import Optional
from local_db import (
    get_setting,
    hash_secret_scrypt,
    is_app_password_configured,
    set_setting,
    verify_app_password,
    verify_secret_scrypt,
)

router = APIRouter(prefix="/api/auth", tags=["Auth"])

# In-memory session unlock state (resets on every sidecar/app launch)
_session_unlocked: bool = False


def is_session_unlocked() -> bool:
    if not is_app_password_configured():
        return True
    return _session_unlocked


def set_session_unlocked(val: bool) -> None:
    global _session_unlocked
    _session_unlocked = val


def _get_int_setting(key: str, default: int) -> int:
    raw = get_setting(key)
    if raw is None:
        return default
    try:
        return int(raw)
    except ValueError:
        return default


def _check_rate_limit() -> None:
    locked_until = _get_int_setting("auth_locked_until", 0)
    now = int(time.time())
    if now < locked_until:
        retry_after = locked_until - now
        raise HTTPException(
            status_code=429,
            detail=f"Too many failed attempts. Try again in {retry_after} seconds.",
            headers={"Retry-After": str(retry_after)},
        )


def _record_failed_attempt() -> int:
    attempts = _get_int_setting("auth_failed_attempts", 0) + 1
    set_setting("auth_failed_attempts", str(attempts))
    if attempts >= 5:
        delay = min(300, 30 * (2 ** (attempts - 5)))
        set_setting("auth_locked_until", str(int(time.time()) + delay))
        raise HTTPException(
            status_code=429,
            detail=f"Too many failed attempts ({attempts}). Locked for {delay} seconds.",
            headers={"Retry-After": str(delay)},
        )
    return 5 - attempts


def _reset_rate_limit() -> None:
    set_setting("auth_failed_attempts", "0")
    set_setting("auth_locked_until", "0")


def _generate_recovery_code() -> str:
    alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
    chunks = ["".join(secrets.choice(alphabet) for _ in range(4)) for _ in range(3)]
    return f"LV-{'-'.join(chunks)}"


class PasswordSetupRequest(BaseModel):
    password: str = Field(min_length=6)


class UnlockRequest(BaseModel):
    password: str = Field(min_length=1)


class ChangePasswordRequest(BaseModel):
    current_password: str = Field(min_length=1)
    new_password: str = Field(min_length=6)


class RecoverPasswordRequest(BaseModel):
    recovery_code: str = Field(min_length=6)
    new_password: str = Field(min_length=6)


class IdleTimeoutRequest(BaseModel):
    idle_timeout_minutes: int = Field(ge=0, le=120)


@router.get("/status")
async def auth_status():
    configured = is_app_password_configured()
    locked_until = _get_int_setting("auth_locked_until", 0)
    now = int(time.time())
    retry_after = max(0, locked_until - now)
    return {
        "password_configured": configured,
        "unlocked": is_session_unlocked(),
        "idle_timeout_minutes": _get_int_setting("idle_timeout_minutes", 10),
        "failed_attempts": _get_int_setting("auth_failed_attempts", 0),
        "retry_after_seconds": retry_after,
    }


@router.post("/setup")
async def setup_password(payload: PasswordSetupRequest):
    if is_app_password_configured():
        raise HTTPException(status_code=400, detail="App password is already configured")

    pw_hash = hash_secret_scrypt(payload.password)
    recovery_code = _generate_recovery_code()
    rec_hash = hash_secret_scrypt(recovery_code.replace("-", "").upper())

    set_setting("app_password_hash", pw_hash)
    set_setting("recovery_code_hash", rec_hash)
    set_setting("idle_timeout_minutes", "10")
    _reset_rate_limit()
    set_session_unlocked(True)

    return {
        "status": "ok",
        "recovery_code": recovery_code,
    }


@router.post("/unlock")
async def unlock(payload: UnlockRequest):
    if not is_app_password_configured():
        set_session_unlocked(True)
        return {"status": "ok"}

    _check_rate_limit()

    if not verify_app_password(payload.password):
        remaining = _record_failed_attempt()
        raise HTTPException(
            status_code=401,
            detail=f"Incorrect password. {remaining} attempt(s) remaining before temporary lockout.",
        )

    _reset_rate_limit()
    set_session_unlocked(True)
    return {"status": "ok"}


@router.post("/lock")
async def lock():
    set_session_unlocked(False)
    return {"status": "locked"}


@router.post("/change-password")
async def change_password(payload: ChangePasswordRequest):
    if not is_app_password_configured():
        raise HTTPException(status_code=400, detail="App password is not set yet")
    if not verify_app_password(payload.current_password):
        raise HTTPException(status_code=401, detail="Current password is incorrect")

    set_setting("app_password_hash", hash_secret_scrypt(payload.new_password))
    return {"status": "ok"}


@router.post("/recover")
async def recover_password(payload: RecoverPasswordRequest):
    if not is_app_password_configured():
        raise HTTPException(status_code=400, detail="App password is not configured")

    _check_rate_limit()
    rec_hash = get_setting("recovery_code_hash")
    normalized = payload.recovery_code.strip().replace("-", "").upper()
    if not rec_hash or not verify_secret_scrypt(normalized, rec_hash):
        remaining = _record_failed_attempt()
        raise HTTPException(
            status_code=401,
            detail=f"Invalid recovery code. {remaining} attempt(s) remaining before temporary lockout.",
        )

    _reset_rate_limit()
    new_pw_hash = hash_secret_scrypt(payload.new_password)
    new_recovery_code = _generate_recovery_code()
    new_rec_hash = hash_secret_scrypt(new_recovery_code.replace("-", "").upper())

    set_setting("app_password_hash", new_pw_hash)
    set_setting("recovery_code_hash", new_rec_hash)
    set_session_unlocked(True)

    return {
        "status": "ok",
        "recovery_code": new_recovery_code,
    }


@router.put("/idle-timeout")
async def update_idle_timeout(payload: IdleTimeoutRequest):
    set_setting("idle_timeout_minutes", str(payload.idle_timeout_minutes))
    return {"status": "ok", "idle_timeout_minutes": payload.idle_timeout_minutes}
