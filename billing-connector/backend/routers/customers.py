from fastapi import APIRouter, HTTPException, status
from database import supabase
from models import CustomerCreateUpdate, CustomerResponse

router = APIRouter(prefix="/api/customers", tags=["customers"])

@router.get("/{phone}", response_model=CustomerResponse)
async def get_customer(phone: str):
    response = supabase.table("offline_customers").select("*").eq("phone", phone).execute()
    if not response.data:
        raise HTTPException(status_code=404, detail="Customer not found")
    return response.data[0]

@router.post("/", response_model=CustomerResponse)
async def create_or_update_customer(customer: CustomerCreateUpdate):
    # Upsert based on phone number (requires UNIQUE constraint on phone, which we have)
    # supabase-py upsert allows conflicts on unique columns
    response = supabase.table("offline_customers").upsert(
        customer.model_dump(exclude_none=True), 
        on_conflict="phone"
    ).execute()
    
    if not response.data:
        raise HTTPException(status_code=500, detail="Failed to create or update customer")
    return response.data[0]
