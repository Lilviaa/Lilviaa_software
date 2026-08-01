from fastapi import APIRouter, Query
from database import supabase

router = APIRouter(prefix="/api/products", tags=["products"])

@router.get("/search")
async def search_products(query: str = Query("", min_length=0)):
    # Simple search on published products, join with product_variants
    # In a real setup, you might use ilike on name or SKU
    req = supabase.table("products").select("*, product_variants(*)").eq("status", "published")
    
    if query:
        # Search by name. Supabase RPC for full text search is better, but ilike works for simple cases.
        req = req.ilike("name", f"%{query}%")
    else:
        # Limit unbounded empty queries to prevent slow rendering
        req = req.limit(50)
        
    response = req.execute()
    return response.data
