from fastapi import APIRouter, HTTPException
from database import supabase
from local_db import (
    get_deletion_audit_log,
    get_hidden_order_ids,
    get_trash_orders,
    is_app_password_configured,
    purge_orders_locally,
    restore_orders,
    soft_delete_orders,
    verify_app_password,
)
from models import (
    OfflineOrderCreate,
    OrderDeleteRequest,
    OrderPurgeRequest,
    OrderResponse,
    OrderRestoreRequest,
    OrderShippingUpdate,
)
from datetime import datetime, timedelta, timezone

router = APIRouter(prefix="/api/orders", tags=["orders"])


def is_order_deletable(order: dict) -> bool:
    """Allow deleting only cancelled orders or unprinted pending orders."""
    status = str(order.get("status") or "").strip().lower()
    is_printed = bool(order.get("is_printed"))
    if status == "cancelled":
        return True
    if status == "pending" and not is_printed:
        return True
    return False


def _filter_orders_by_search_and_date(data: list, search: str = None, date: str = None) -> list:
    result = data
    if date:
        result = [o for o in result if str(o.get("created_at") or "").startswith(date)]
    if search:
        search_lower = search.lower()
        filtered_data = []
        for order in result:
            match = False
            if search_lower in str(order.get("id") or "").lower():
                match = True
            elif search_lower in str(order.get("display_id") or "").lower():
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
    return result


@router.get("/")
async def get_orders(source: str = None, search: str = None, date: str = None):
    if source in ("trash", "trash_online", "trash_offline"):
        trashed = get_trash_orders()
        if source == "trash_online":
            trashed = [o for o in trashed if o.get("order_source") == "online"]
        elif source == "trash_offline":
            trashed = [o for o in trashed if o.get("order_source") == "offline"]
        return _filter_orders_by_search_and_date(trashed, search=search, date=date)

    req = supabase.table("orders").select("*, order_items(*, product_variants(*, products(name)))").order("created_at", desc=True)
    if source == "printed":
        req = req.eq("order_source", "online").eq("is_printed", True)
    elif source == "online":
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
        start_date = f"{date}T00:00:00Z"
        end_date = f"{date}T23:59:59Z"
        req = req.gte("created_at", start_date).lte("created_at", end_date)
    elif not search and source in ["printed", "online_all", "offline_all", "offline_printed"]:
        twenty_four_hours_ago = (datetime.now(timezone.utc) - timedelta(hours=24)).isoformat()
        req = req.gte("created_at", twenty_four_hours_ago)

    response = req.execute()
    hidden_ids = get_hidden_order_ids()
    data = [o for o in response.data if o.get("id") not in hidden_ids]
    return _filter_orders_by_search_and_date(data, search=search)


@router.get("/audit-log")
async def get_audit_log(limit: int = 100):
    return get_deletion_audit_log(limit=limit)


@router.post("/delete")
async def soft_delete_order_batch(payload: OrderDeleteRequest):
    if not payload.order_ids:
        raise HTTPException(status_code=400, detail="No order IDs provided")

    is_bulk = len(payload.order_ids) > 1
    if is_bulk and is_app_password_configured():
        if not verify_app_password(payload.password):
            raise HTTPException(status_code=403, detail="Valid app password is required for bulk delete")

    res = supabase.table("orders").select("*, order_items(*, product_variants(*, products(name)))").in_("id", payload.order_ids).execute()
    found_orders = res.data or []
    if not found_orders:
        raise HTTPException(status_code=404, detail="No matching orders found")

    ineligible = [o.get("display_id") or o.get("id") for o in found_orders if not is_order_deletable(o)]
    if ineligible:
        raise HTTPException(
            status_code=400,
            detail=f"Cannot delete paid/completed/printed orders unless cancelled: {', '.join(map(str, ineligible))}",
        )

    deleted_ids = soft_delete_orders(found_orders, reason=payload.reason)
    return {"status": "success", "deleted_ids": deleted_ids}


@router.post("/restore")
async def restore_order_batch(payload: OrderRestoreRequest):
    if not payload.order_ids:
        raise HTTPException(status_code=400, detail="No order IDs provided")
    restored_ids = restore_orders(payload.order_ids)
    return {"status": "success", "restored_ids": restored_ids}


@router.post("/purge")
async def purge_order_batch(payload: OrderPurgeRequest):
    if not payload.order_ids:
        raise HTTPException(status_code=400, detail="No order IDs provided")

    if is_app_password_configured() and not verify_app_password(payload.password):
        raise HTTPException(status_code=403, detail="Valid app password is required for permanent deletion")

    remote_deleted = False
    if payload.delete_remote:
        try:
            supabase.table("order_items").delete().in_("order_id", payload.order_ids).execute()
            supabase.table("orders").delete().in_("id", payload.order_ids).execute()
            remote_deleted = True
        except Exception as e:
            raise HTTPException(
                status_code=400,
                detail=f"Remote Supabase delete failed (orders may have payment/FK references): {e}",
            )

    purged_ids = purge_orders_locally(payload.order_ids, remote_deleted=remote_deleted)
    return {"status": "success", "purged_ids": purged_ids, "remote_deleted": remote_deleted}

@router.patch("/{order_id}/print")
async def mark_order_as_printed(order_id: str):
    try:
        response = supabase.table("orders").update({"is_printed": True}).eq("id", order_id).execute()
        if len(response.data) == 0:
            raise HTTPException(status_code=404, detail="Order not found")
        return {"status": "success"}
    except HTTPException:
        raise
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
    except HTTPException:
        raise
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
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
