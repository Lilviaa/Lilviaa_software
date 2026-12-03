const API_BASE = "http://127.0.0.1:8001/api";

export interface ApiVariant {
  id: string;
  product_id: string;
  size: string;
  sku: string;
  stock: number;
  price_override: number | null;
}

export interface ApiProduct {
  id: string;
  name: string;
  slug: string;
  base_price: number;
  sale_price: number | null;
  product_variants: ApiVariant[];
}

export interface ApiCustomer {
  id?: string;
  phone: string;
  name: string;
  address?: string;
  gst?: string;
}

export interface OfflineOrderItemPayload {
  product_variant_id: string;
  quantity: number;
  unit_price: number;
  total_price: number;
}

export interface OfflineOrderPayload {
  offline_customer_name: string;
  offline_customer_phone: string;
  total_amount: number;
  subtotal: number;
  discount_amount: number;
  taxable_amount: number;
  shipping_amount: number;
  gst_percentage: number;
  gst_amount: number;
  grand_total: number;
  payment_method: string;
  cashier_id?: string;
  courier_name?: string | null;
  tracking_number?: string | null;
  items: OfflineOrderItemPayload[];
}

export async function fetchCustomer(phone: string): Promise<ApiCustomer | null> {
  const res = await fetch(`${API_BASE}/customers/${phone}`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error("Failed to fetch customer");
  return res.json();
}

export async function upsertCustomer(customer: ApiCustomer): Promise<ApiCustomer> {
  const res = await fetch(`${API_BASE}/customers/`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(customer),
  });
  if (!res.ok) throw new Error("Failed to upsert customer");
  return res.json();
}

export async function searchProducts(query: string): Promise<ApiProduct[]> {
  const res = await fetch(`${API_BASE}/products/search?query=${encodeURIComponent(query)}`);
  if (!res.ok) throw new Error("Failed to fetch products");
  return res.json();
}

export async function createOfflineOrder(order: OfflineOrderPayload): Promise<{order_id: string}> {
  const res = await fetch(`${API_BASE}/orders/offline`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(order),
  });
  if (!res.ok) {
    const error = await res.json();
    let errorMessage = "Failed to create order";
    if (error.detail) {
      if (Array.isArray(error.detail)) {
        errorMessage = error.detail.map((e: any) => `${e.loc.join('.')}: ${e.msg}`).join(', ');
      } else {
        errorMessage = error.detail;
      }
    }
    throw new Error(errorMessage);
  }
  return res.json();
}

export async function fetchOrders(source?: string, search?: string, date?: string): Promise<any[]> {
  const url = new URL(`${API_BASE}/orders/`);
  if (source) url.searchParams.append("source", source);
  if (search) url.searchParams.append("search", search);
  if (date) url.searchParams.append("date", date);
  
  const res = await fetch(url.toString());
  if (!res.ok) throw new Error("Failed to fetch orders");
  return res.json();
}

export async function fetchOrderById(orderId: string): Promise<any> {
  const res = await fetch(`${API_BASE}/orders/${orderId}`);
  if (!res.ok) throw new Error("Failed to fetch order");
  return res.json();
}

export async function fetchCompanySettings(): Promise<any> {
  const res = await fetch(`${API_BASE}/company-settings/`);
  if (!res.ok) throw new Error("Failed to fetch company settings");
  return res.json();
}

export async function markOrderAsPrinted(orderId: string): Promise<void> {
  const res = await fetch(`${API_BASE}/orders/${orderId}/print`, {
    method: "PATCH"
  });
  if (!res.ok) throw new Error("Failed to mark order as printed");
}

export async function updateOrderShipping(
  orderId: string,
  payload: { courier_name?: string | null; tracking_number?: string | null }
): Promise<{ status: string; order?: any }> {
  const res = await fetch(`${API_BASE}/orders/${orderId}/shipping`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error("Failed to update order shipping details");
  return res.json();
}

export async function createCustomProduct(payload: { name: string, price: number, gst_percentage: number }) {
  const res = await fetch(`${API_BASE}/products/custom`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
  if (!res.ok) throw new Error("Failed to create custom product");
  return res.json();
}

export async function softDeleteOrders(payload: {
  order_ids: string[];
  password?: string;
  reason?: string;
}): Promise<{ status: string; deleted_ids: string[] }> {
  const res = await fetch(`${API_BASE}/orders/delete`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || "Failed to delete orders");
  }
  return res.json();
}

export async function restoreOrders(orderIds: string[]): Promise<{ status: string; restored_ids: string[] }> {
  const res = await fetch(`${API_BASE}/orders/restore`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ order_ids: orderIds }),
  });
  if (!res.ok) throw new Error("Failed to restore orders");
  return res.json();
}

export async function purgeOrders(payload: {
  order_ids: string[];
  delete_remote: boolean;
  password?: string;
}): Promise<{ status: string; purged_ids: string[]; remote_deleted: boolean }> {
  const res = await fetch(`${API_BASE}/orders/purge`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || "Failed to permanently delete orders");
  }
  return res.json();
}

export async function fetchDeletionAuditLog(limit = 100): Promise<any[]> {
  const res = await fetch(`${API_BASE}/orders/audit-log?limit=${limit}`);
  if (!res.ok) throw new Error("Failed to fetch deletion audit log");
  return res.json();
}
