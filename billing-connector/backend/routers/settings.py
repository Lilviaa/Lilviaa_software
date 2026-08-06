from fastapi import APIRouter
from database import supabase

router = APIRouter(prefix="/api/company-settings", tags=["settings"])

@router.get("/")
async def get_settings():
    response = supabase.table("company_settings").select("*").limit(1).execute()
    if response.data:
        return response.data[0]
    return {}
