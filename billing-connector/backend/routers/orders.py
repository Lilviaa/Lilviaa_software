from fastapi import APIRouter, HTTPException
from database import supabase
from models import OfflineOrderCreate, OrderResponse
from datetime import datetime

router = APIRouter(prefix="/api/orders", tags=["orders"])

@router.get("/")
async def get_orders(source: str = None):
    req = supabase.table("orders").select("*, order_items(*, product_variants(*, products(name)))").order("created_at", desc=True)
    if source == "printed":
        req = req.eq("order_source", "online").eq("is_printed", True)
    elif source == "online":
        # Usually we only want to show unprinted online orders in the 'online' tab
        # Use neq(True) to handle both False and NULL values for backward compatibility
        req = req.eq("order_source", "online").neq("is_printed", True)
    elif source == "offline":
        req = req.eq("order_source", "offline")
    response = req.execute()
    return response.data

@router.patch("/{order_id}/print")
async def mark_order_as_printed(order_id: str):
    try:
        response = supabase.table("orders").update({"is_printed": True}).eq("id", order_id).execute()
        if len(response.data) == 0:
            raise HTTPException(status_code=404, detail="Order not found")
        return {"status": "success"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/{order_id}")
async def get_order(order_id: str):
    response = supabase.table("orders").select("*, order_items(*, product_variants(*, products(name)))").eq("id", order_id).single().execute()
    return response.data

@router.post("/offline", response_model=OrderResponse)
async def create_offline_order(order: OfflineOrderCreate):
    # Call the RPC function for atomic stock deduction and order creation
    try:
        rpc_payload = {
            "p_offline_customer_name": order.offline_customer_name,
            "p_offline_customer_phone": order.offline_customer_phone,
            "p_total_amount": order.total_amount,
            "p_payment_method": order.payment_method,
            "p_cashier_id": order.cashier_id,
            "p_items": [{"product_variant_id": str(item.product_variant_id), "quantity": item.quantity, "unit_price": item.unit_price, "total_price": item.total_price} for item in order.items]
        }
        
        response = supabase.rpc("create_offline_order", rpc_payload).execute()
        order_id = response.data
        
        # Update order with the extra financial fields since the RPC doesn't accept them
        supabase.table("orders").update({
            "subtotal": order.subtotal,
            "discount_amount": order.discount_amount,
            "taxable_amount": order.taxable_amount,
            "shipping_amount": order.shipping_amount,
            "gst_percentage": order.gst_percentage,
            "gst_amount": order.gst_amount,
        }).eq("id", order_id).execute()
        
        return OrderResponse(order_id=order_id)
    except Exception as e:
        # The RPC raises exceptions for insufficient stock or variant not found
        raise HTTPException(status_code=400, detail=str(e))

@router.get("/online/poll")
async def poll_online_orders(last_checked_at: str):
    """
    Poll for new online orders created after last_checked_at.
    Frontend should pass the ISO timestamp of the last successful poll.
    """
    try:
        # Ensure it's a valid timestamp string format if needed, but Supabase handles ISO strings
        response = supabase.table("orders") \
            .select("*, order_items(*, product_variants(*, products(name)))") \
            .eq("order_source", "online") \
            .gt("created_at", last_checked_at) \
            .order("created_at", desc=False) \
            .execute()
            
        return response.data
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
