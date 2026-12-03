import hashlib
import hmac
import json
import os
import shutil
import sqlite3
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional


APP_DIR_NAME = "Lilviaa Billing"


def get_app_data_dir() -> Path:
    """Return the per-user AppData directory for Lilviaa Billing."""
    override = os.getenv("LILVIAA_APPDATA_DIR")
    if override:
        base = Path(override)
    elif sys.platform == "win32":
        appdata = os.getenv("APPDATA") or str(Path.home() / "AppData" / "Roaming")
        base = Path(appdata) / APP_DIR_NAME
    else:
        base = Path.home() / ".local" / "share" / APP_DIR_NAME
    base.mkdir(parents=True, exist_ok=True)
    return base


def get_db_path() -> Path:
    data_dir = get_app_data_dir() / "data"
    data_dir.mkdir(parents=True, exist_ok=True)
    return data_dir / "lilviaa_local.db"


def get_default_backup_dir() -> Path:
    backup_dir = get_app_data_dir() / "backups"
    backup_dir.mkdir(parents=True, exist_ok=True)
    return backup_dir


def get_logs_dir() -> Path:
    logs_dir = get_app_data_dir() / "logs"
    logs_dir.mkdir(parents=True, exist_ok=True)
    return logs_dir


def _get_migrations_dir() -> Path:
    if getattr(sys, "frozen", False) and hasattr(sys, "_MEIPASS"):
        candidate = Path(sys._MEIPASS) / "local_migrations"
        if candidate.exists():
            return candidate
    return Path(__file__).resolve().parent / "local_migrations"


def get_connection() -> sqlite3.Connection:
    conn = sqlite3.connect(str(get_db_path()), check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL;")
    conn.execute("PRAGMA foreign_keys=ON;")
    return conn


def backup_local_db(reason: str = "manual") -> Optional[Path]:
    """Create a timestamped backup copy of the local SQLite database if it exists."""
    db_path = get_db_path()
    if not db_path.exists():
        return None
    backup_root = get_default_backup_dir() / "db_snapshots"
    backup_root.mkdir(parents=True, exist_ok=True)
    stamp = datetime.now(timezone.utc).strftime("%Y%m%d_%H%M%S")
    dest = backup_root / f"lilviaa_local_{reason}_{stamp}.db"
    shutil.copy2(db_path, dest)
    return dest


def run_local_migrations() -> List[int]:
    """Run pending SQLite migrations safely, backing up the DB beforehand if already present."""
    migrations_dir = _get_migrations_dir()
    if not migrations_dir.exists():
        return []

    sql_files = sorted(migrations_dir.glob("*.sql"))
    if not sql_files:
        return []

    db_path = get_db_path()
    db_existed = db_path.exists() and db_path.stat().st_size > 0

    conn = get_connection()
    try:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS schema_migrations (
                version INTEGER PRIMARY KEY,
                name TEXT NOT NULL,
                applied_at TEXT NOT NULL
            )
            """
        )
        conn.commit()
        applied_versions = {
            row["version"]
            for row in conn.execute("SELECT version FROM schema_migrations").fetchall()
        }

        pending = []
        for sql_file in sql_files:
            prefix = sql_file.stem.split("_")[0]
            try:
                version = int(prefix)
            except ValueError:
                continue
            if version not in applied_versions:
                pending.append((version, sql_file))

        if not pending:
            return []

        if db_existed:
            backup_local_db(reason=f"pre_migration_v{pending[0][0]}")

        applied_now: List[int] = []
        now_iso = datetime.now(timezone.utc).isoformat()
        for version, sql_file in pending:
            sql_text = sql_file.read_text(encoding="utf-8")
            with conn:
                conn.executescript(sql_text)
                conn.execute(
                    "INSERT OR REPLACE INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)",
                    (version, sql_file.name, now_iso),
                )
            applied_now.append(version)
        return applied_now
    finally:
        conn.close()


def get_hidden_order_ids() -> set[str]:
    """Return all order IDs that are soft-deleted or permanently hidden locally."""
    conn = get_connection()
    try:
        rows = conn.execute("SELECT order_id FROM local_order_trash").fetchall()
        return {r["order_id"] for r in rows}
    finally:
        conn.close()


def get_trash_orders() -> List[Dict[str, Any]]:
    """Return soft-deleted orders not yet permanently purged."""
    conn = get_connection()
    try:
        rows = conn.execute(
            """
            SELECT order_id, display_id, order_source, order_status, snapshot_json, deleted_at
            FROM local_order_trash
            WHERE purged_at IS NULL
            ORDER BY deleted_at DESC
            """
        ).fetchall()
        result = []
        for r in rows:
            snap = {}
            if r["snapshot_json"]:
                try:
                    snap = json.loads(r["snapshot_json"])
                except Exception:
                    snap = {}
            snap.setdefault("id", r["order_id"])
            snap.setdefault("display_id", r["display_id"])
            snap.setdefault("order_source", r["order_source"])
            snap.setdefault("status", r["order_status"])
            snap["deleted_at"] = r["deleted_at"]
            result.append(snap)
        return result
    finally:
        conn.close()


def soft_delete_orders(orders: List[Dict[str, Any]], reason: Optional[str] = None) -> List[str]:
    now_iso = datetime.now(timezone.utc).isoformat()
    conn = get_connection()
    deleted_ids: List[str] = []
    try:
        with conn:
            for order in orders:
                oid = str(order["id"])
                display_id = order.get("display_id")
                source = order.get("order_source")
                status = order.get("status")
                snapshot = json.dumps(order, default=str)
                conn.execute(
                    """
                    INSERT INTO local_order_trash
                        (order_id, display_id, order_source, order_status, snapshot_json, deleted_at, purged_at)
                    VALUES (?, ?, ?, ?, ?, ?, NULL)
                    ON CONFLICT(order_id) DO UPDATE SET
                        display_id = excluded.display_id,
                        order_source = excluded.order_source,
                        order_status = excluded.order_status,
                        snapshot_json = excluded.snapshot_json,
                        deleted_at = excluded.deleted_at,
                        purged_at = NULL
                    """,
                    (oid, display_id, source, status, snapshot, now_iso),
                )
                conn.execute(
                    """
                    INSERT INTO deletion_audit_log
                        (order_id, display_id, order_source, order_status, action, details, created_at)
                    VALUES (?, ?, ?, ?, 'soft_delete', ?, ?)
                    """,
                    (oid, display_id, source, status, reason or "Moved to Trash", now_iso),
                )
                _append_audit_file("soft_delete", oid, display_id, source, status, reason or "Moved to Trash", now_iso)
                deleted_ids.append(oid)
        return deleted_ids
    finally:
        conn.close()


def restore_orders(order_ids: List[str]) -> List[str]:
    now_iso = datetime.now(timezone.utc).isoformat()
    conn = get_connection()
    restored: List[str] = []
    try:
        with conn:
            for oid in order_ids:
                row = conn.execute(
                    "SELECT order_id, display_id, order_source, order_status FROM local_order_trash WHERE order_id = ? AND purged_at IS NULL",
                    (oid,),
                ).fetchone()
                if not row:
                    continue
                conn.execute("DELETE FROM local_order_trash WHERE order_id = ?", (oid,))
                conn.execute(
                    """
                    INSERT INTO deletion_audit_log
                        (order_id, display_id, order_source, order_status, action, details, created_at)
                    VALUES (?, ?, ?, ?, 'restore', ?, ?)
                    """,
                    (oid, row["display_id"], row["order_source"], row["order_status"], "Restored from Trash", now_iso),
                )
                _append_audit_file("restore", oid, row["display_id"], row["order_source"], row["order_status"], "Restored from Trash", now_iso)
                restored.append(oid)
        return restored
    finally:
        conn.close()


def purge_orders_locally(order_ids: List[str], remote_deleted: bool = False) -> List[str]:
    now_iso = datetime.now(timezone.utc).isoformat()
    action = "permanent_delete_remote" if remote_deleted else "permanent_delete_local"
    details = (
        "Permanently deleted locally and from remote Supabase"
        if remote_deleted
        else "Permanently hidden locally (remote Supabase untouched)"
    )
    conn = get_connection()
    purged: List[str] = []
    try:
        with conn:
            for oid in order_ids:
                row = conn.execute(
                    "SELECT order_id, display_id, order_source, order_status FROM local_order_trash WHERE order_id = ? AND purged_at IS NULL",
                    (oid,),
                ).fetchone()
                if not row:
                    continue
                conn.execute(
                    "UPDATE local_order_trash SET purged_at = ? WHERE order_id = ?",
                    (now_iso, oid),
                )
                conn.execute(
                    """
                    INSERT INTO deletion_audit_log
                        (order_id, display_id, order_source, order_status, action, details, created_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?)
                    """,
                    (oid, row["display_id"], row["order_source"], row["order_status"], action, details, now_iso),
                )
                _append_audit_file(action, oid, row["display_id"], row["order_source"], row["order_status"], details, now_iso)
                purged.append(oid)
        return purged
    finally:
        conn.close()


def get_deletion_audit_log(limit: int = 100) -> List[Dict[str, Any]]:
    conn = get_connection()
    try:
        rows = conn.execute(
            """
            SELECT id, order_id, display_id, order_source, order_status, action, details, created_at
            FROM deletion_audit_log
            ORDER BY id DESC
            LIMIT ?
            """,
            (limit,),
        ).fetchall()
        return [dict(r) for r in rows]
    finally:
        conn.close()


def _append_audit_file(
    action: str,
    order_id: str,
    display_id: Optional[str],
    order_source: Optional[str],
    order_status: Optional[str],
    details: str,
    timestamp: str,
) -> None:
    log_path = get_logs_dir() / "deletion_audit.log"
    line = f"{timestamp} | {action} | order_id={order_id} | display_id={display_id or '-'} | source={order_source or '-'} | status={order_status or '-'} | {details}\n"
    with log_path.open("a", encoding="utf-8") as f:
        f.write(line)


# --- App settings & password hashing helpers (scrypt) ---

def get_setting(key: str) -> Optional[str]:
    conn = get_connection()
    try:
        row = conn.execute("SELECT value FROM app_settings WHERE key = ?", (key,)).fetchone()
        return row["value"] if row else None
    finally:
        conn.close()


def set_setting(key: str, value: str) -> None:
    now_iso = datetime.now(timezone.utc).isoformat()
    conn = get_connection()
    try:
        with conn:
            conn.execute(
                """
                INSERT INTO app_settings (key, value, updated_at)
                VALUES (?, ?, ?)
                ON CONFLICT(key) DO UPDATE SET
                    value = excluded.value,
                    updated_at = excluded.updated_at
                """,
                (key, value, now_iso),
            )
    finally:
        conn.close()


def hash_secret_scrypt(secret: str, salt: Optional[bytes] = None) -> str:
    if salt is None:
        salt = os.urandom(16)
    derived = hashlib.scrypt(secret.encode("utf-8"), salt=salt, n=2**14, r=8, p=1, dklen=32)
    return f"scrypt$16384$8$1${salt.hex()}${derived.hex()}"


def verify_secret_scrypt(secret: str, stored: str) -> bool:
    try:
        parts = stored.split("$")
        if len(parts) != 6 or parts[0] != "scrypt":
            return False
        n, r, p = int(parts[1]), int(parts[2]), int(parts[3])
        salt = bytes.fromhex(parts[4])
        expected = bytes.fromhex(parts[5])
        derived = hashlib.scrypt(secret.encode("utf-8"), salt=salt, n=n, r=r, p=p, dklen=len(expected))
        return hmac.compare_digest(derived, expected)
    except Exception:
        return False


def is_app_password_configured() -> bool:
    return get_setting("app_password_hash") is not None


def verify_app_password(password: Optional[str]) -> bool:
    stored = get_setting("app_password_hash")
    if not stored:
        return False
    if not password:
        return False
    return verify_secret_scrypt(password, stored)
