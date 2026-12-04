from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import Optional
from database import NO_INTERNET_MSG, get_connection_mode, is_network_exception, reload_client, supabase

router = APIRouter(prefix="/api/company-settings", tags=["settings"])


class ConnectionReloadPayload(BaseModel):
    proxy_url: Optional[str] = None
    proxy_token: Optional[str] = None
    supabase_url: Optional[str] = None
    supabase_anon_key: Optional[str] = None


@router.get("/")
async def get_settings():
    response = supabase.table("company_settings").select("*").limit(1).execute()
    if response.data:
        return response.data[0]
    return {}


@router.get("/connection-mode")
async def connection_mode():
    return {"mode": get_connection_mode()}


@router.get("/connection-status")
async def connection_status():
    mode = get_connection_mode()
    if mode == "unconfigured":
        return {
            "status": "unconfigured",
            "mode": mode,
            "connected": False,
            "company_name": None,
            "detail": "Server connection not configured. Open Settings -> Server Proxy Connection.",
        }
    try:
        res = supabase.table("company_settings").select("company_name").limit(1).execute()
        company_name = res.data[0].get("company_name") if res.data else None
        return {
            "status": "online",
            "mode": mode,
            "connected": True,
            "company_name": company_name,
            "detail": f"Connected Online ({company_name or 'Supabase'}) via {'Vercel /api/proxy' if mode == 'proxy' else 'Direct Supabase'}",
        }
    except HTTPException as he:
        if he.status_code == 503 and NO_INTERNET_MSG in str(he.detail):
            return {
                "status": "no_internet",
                "mode": mode,
                "connected": False,
                "company_name": None,
                "detail": NO_INTERNET_MSG,
            }
        if he.status_code == 401:
            return {
                "status": "auth_error",
                "mode": mode,
                "connected": False,
                "company_name": None,
                "detail": str(he.detail),
            }
        return {
            "status": "error",
            "mode": mode,
            "connected": False,
            "company_name": None,
            "detail": str(he.detail),
        }
    except Exception as e:
        if is_network_exception(e):
            return {
                "status": "no_internet",
                "mode": mode,
                "connected": False,
                "company_name": None,
                "detail": NO_INTERNET_MSG,
            }
        return {
            "status": "error",
            "mode": mode,
            "connected": False,
            "company_name": None,
            "detail": str(e),
        }


@router.post("/reload-connection")
async def reload_connection(payload: ConnectionReloadPayload):
    mode = reload_client(
        proxy_url=payload.proxy_url,
        proxy_token=payload.proxy_token,
        supabase_url=payload.supabase_url,
        supabase_anon_key=payload.supabase_anon_key,
    )
    return {"status": "ok", "mode": mode}
