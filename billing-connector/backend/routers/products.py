from fastapi import APIRouter, Query
from database import supabase

router = APIRouter(prefix="/api/products", tags=["products"])

@router.get("/search")
async def search_products(query: str = Query("", min_length=0)):
    # Simple search on published products, join with product_variants
    # In a real setup, you might use ilike on name or SKU
    req = supabase.table("products").select("*, product_variants(*)").in_("status", ["published", "draft", "archived"])
    
    if query:
        # Search by name. Supabase RPC for full text search is better, but ilike works for simple cases.
        req = req.ilike("name", f"%{query}%")
    else:
        # Limit unbounded empty queries to prevent slow rendering
        req = req.limit(50)
        
    response = req.execute()
    return response.data

from pydantic import BaseModel
from typing import Optional

class CustomProductCreate(BaseModel):
    name: str
    price: float
    gst_percentage: Optional[float] = 0.0

@router.post("/custom")
async def create_custom_product(product: CustomProductCreate):
    """
    Creates a custom product and variant on the fly for POS billing.
    """
    import uuid
    from datetime import datetime, timezone

    # We use a default category_id or omit it if nullable. 
    # Usually it's better to omit if possible, or fetch the first one.
    # Let's see if we can just insert without category_id.
    
    prod_id = str(uuid.uuid4())
    slug = f"custom-item-{prod_id[:8]}"
    
    # Create product
    prod_res = supabase.table("products").insert({
        "id": prod_id,
        "name": product.name,
        "slug": slug,
        "base_price": product.price,
        # Leaving status as default (likely published) based on user feedback
        "description": "Custom POS Item",
        "created_at": datetime.now(timezone.utc).isoformat()
    }).execute()
    
    if not prod_res.data:
        # Try fetching a default category if category_id is required
        cat_res = supabase.table("categories").select("id").limit(1).execute()
        cat_id = cat_res.data[0]["id"] if cat_res.data else None
        
        prod_res = supabase.table("products").insert({
            "id": prod_id,
            "name": product.name,
            "slug": slug,
            "base_price": product.price,
            "category_id": cat_id,
            "description": "Custom POS Item",
            "created_at": datetime.now(timezone.utc).isoformat()
        }).execute()

    # Create variant
    var_id = str(uuid.uuid4())
    var_res = supabase.table("product_variants").insert({
        "id": var_id,
        "product_id": prod_id,
        "size": "Custom",
        "sku": f"CUSTOM-{prod_id[:6]}",
        "stock": 1000, # Large stock for POS
        "created_at": datetime.now(timezone.utc).isoformat()
    }).execute()
    
    return {
        "product_id": prod_id,
        "variant_id": var_id,
        "name": product.name,
        "price": product.price,
        "gst_percentage": product.gst_percentage
    }
