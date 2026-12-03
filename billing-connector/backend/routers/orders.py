from fastapi import APIRouter, HTTPException
from database import supabase
from models import OfflineOrderCreate, OrderResponse, OrderShippingUpdate
from datetime import datetime

router = APIRouter(prefix="/api/orders", tags=["orders"])

from datetime import datetime, timedelta, timezone

@router.get("/")
async def get_orders(source: str = None, search: str = None, date: str = None):
    req = supabase.table("orders").select("*, order_items(*, product_variants(*, products(name)))").order("created_at", desc=True)
    if source == "printed":
        req = req.eq("order_source", "online").eq("is_printed", True)
    elif source == "online":
        # Usually we only want to show unprinted online orders in the 'online' tab
        # Use or_ to handle both False and NULL values for backward compatibility
        req = req.eq("order_source", "online").or_("is_printed.is.null,is_printed.eq.false")
    elif source == "online_all":
        req = req.eq("order_source", "online")
    elif source == "offline":
        req = req.eq("order_source", "offline").or_("is_printed.is.null,is_printed.eq.false")
    elif source == "offline_all":
        req = req.eq("order_source", "offline")
    elif source == "offline_printed":
        req = req.eq("order_source", "offline").eq("is_printed", True)
        
    if date:
        # date format "YYYY-MM-DD"
        start_date = f"{date}T00:00:00Z"
        end_date = f"{date}T23:59:59Z"
        req = req.gte("created_at", start_date).lte("created_at", end_date)
    elif not search and source in ["printed", "online_all", "offline_all", "offline_printed"]:
        # By default, restrict 'all' and 'printed' tabs to last 24h unless searched
        twenty_four_hours_ago = (datetime.now(timezone.utc) - timedelta(hours=24)).isoformat()
        req = req.gte("created_at", twenty_four_hours_ago)

    response = req.execute()
    data = response.data
    
    if search:
        search_lower = search.lower()
        filtered_data = []
        for order in data:
            match = False
            if search_lower in order.get("id", "").lower():
                match = True
            elif search_lower in (order.get("offline_customer_name") or "").lower():
                match = True
            elif search_lower in (order.get("offline_customer_phone") or "").lower():
                match = True
            else:
                shipping = order.get("shipping_address") or {}
                if search_lower in (shipping.get("full_name") or "").lower() or search_lower in (shipping.get("phone") or "").lower():
                    match = True
            if match:
                filtered_data.append(order)
        return filtered_data
        
    return data

@router.patch("/{order_id}/print")
async def mark_order_as_printed(order_id: str):
    try:
        response = supabase.table("orders").update({"is_printed": True}).eq("id", order_id).execute()
        if len(response.data) == 0:
            raise HTTPException(status_code=404, detail="Order not found")
        return {"status": "success"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.patch("/{order_id}/shipping")
async def update_order_shipping(order_id: str, payload: OrderShippingUpdate):
    try:
        update_data = {}
        if payload.courier_name is not None:
            update_data["courier_name"] = payload.courier_name.strip() or None
        if payload.tracking_number is not None:
            update_data["tracking_number"] = payload.tracking_number.strip() or None
        if not update_data:
            return {"status": "no_changes"}
        response = supabase.table("orders").update(update_data).eq("id", order_id).execute()
        if len(response.data) == 0:
            raise HTTPException(status_code=404, detail="Order not found")
        return {"status": "success", "order": response.data[0]}
    except HTTPException:
        raise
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
        
        # Update order with the extra financial and optional shipping fields since the RPC doesn't accept them
        update_fields = {
            "subtotal": order.subtotal,
            "discount_amount": order.discount_amount,
            "taxable_amount": order.taxable_amount,
            "shipping_amount": order.shipping_amount,
            "gst_percentage": order.gst_percentage,
            "gst_amount": order.gst_amount,
        }
        if order.courier_name is not None:
            update_fields["courier_name"] = order.courier_name.strip() or None
        if order.tracking_number is not None:
            update_fields["tracking_number"] = order.tracking_number.strip() or None

        supabase.table("orders").update(update_fields).eq("id", order_id).execute()
        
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
