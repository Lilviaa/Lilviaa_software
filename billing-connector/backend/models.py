from pydantic import BaseModel, Field
from typing import Optional, List
from datetime import datetime
from uuid import UUID

class CustomerCreateUpdate(BaseModel):
    phone: str
    name: str
    address: Optional[str] = None
    gst: Optional[str] = None

class CustomerResponse(CustomerCreateUpdate):
    id: UUID
    created_at: datetime
    updated_at: datetime

class OfflineOrderItem(BaseModel):
    product_variant_id: UUID
    quantity: int
    unit_price: float
    total_price: float

class OfflineOrderCreate(BaseModel):
    offline_customer_name: str
    offline_customer_phone: str
    total_amount: float
    subtotal: float
    discount_amount: float
    taxable_amount: float
    shipping_amount: float
    gst_percentage: float
    gst_amount: float
    grand_total: float
    payment_method: str = Field(pattern="^(upi|card|netbanking|cod|cash)$")
    cashier_id: Optional[str] = None
    courier_name: Optional[str] = None
    tracking_number: Optional[str] = None
    items: List[OfflineOrderItem]

class OrderShippingUpdate(BaseModel):
    courier_name: Optional[str] = None
    tracking_number: Optional[str] = None

class OrderDeleteRequest(BaseModel):
    order_ids: List[str]
    password: Optional[str] = None
    reason: Optional[str] = None

class OrderRestoreRequest(BaseModel):
    order_ids: List[str]

class OrderPurgeRequest(BaseModel):
    order_ids: List[str]
    delete_remote: bool = False
    password: Optional[str] = None

class OrderResponse(BaseModel):
    order_id: UUID

class OnlineOrderPollRequest(BaseModel):
    last_checked_at: datetime
