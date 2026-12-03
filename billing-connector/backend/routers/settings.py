from fastapi import APIRouter
from pydantic import BaseModel
from typing import Optional
from database import get_connection_mode, reload_client, supabase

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
            "mode": mode,
            "connected": False,
            "company_name": None,
            "detail": "Server proxy not configured. Open Settings -> Server Proxy Connection.",
        }
    try:
        res = supabase.table("company_settings").select("company_name").limit(1).execute()
        company_name = res.data[0].get("company_name") if res.data else None
        return {
            "mode": mode,
            "connected": True,
            "company_name": company_name,
            "detail": f"Connected via {'Vercel /api/proxy' if mode == 'proxy' else 'Direct Supabase'}",
        }
    except Exception as e:
        return {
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
