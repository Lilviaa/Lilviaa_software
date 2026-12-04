import { invoke } from "@tauri-apps/api/core";

const SERVER_BASE = "http://127.0.0.1:8001";
const API_BASE = `${SERVER_BASE}/api`;

let cachedSessionToken: string | null = null;

export async function getSessionToken(): Promise<string> {
  if (cachedSessionToken !== null) return cachedSessionToken;
  try {
    const token = await invoke<string>("get_session_token");
    cachedSessionToken = token || "";
  } catch {
    cachedSessionToken = "";
  }
  return cachedSessionToken;
}

export const NO_INTERNET_MESSAGE = "No internet connection. Please connect to the internet and try again.";

export async function apiFetch(pathOrUrl: string, init: RequestInit = {}): Promise<Response> {
  const token = await getSessionToken();
  const headers = new Headers(init.headers || {});
  if (token) {
    headers.set("X-Session-Token", token);
  }
  const url = pathOrUrl.startsWith("http") ? pathOrUrl : `${SERVER_BASE}${pathOrUrl}`;
  try {
    return await fetch(url, { ...init, headers });
  } catch {
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      throw new Error(NO_INTERNET_MESSAGE);
    }
    throw new Error("Unable to reach the local billing service. Please restart the app.");
  }
}

async function parseApiError(res: Response, fallback: string): Promise<string> {
  try {
    const body = await res.json();
    if (body?.detail) {
      if (Array.isArray(body.detail)) {
        return body.detail.map((e: any) => `${e.loc.join(".")}: ${e.msg}`).join(", ");
      }
      return String(body.detail);
    }
  } catch {
    // ignore JSON parse failure
  }
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    return NO_INTERNET_MESSAGE;
  }
  return fallback;
}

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
  const res = await apiFetch(`${API_BASE}/customers/${phone}`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(await parseApiError(res, "Failed to fetch customer"));
  return res.json();
}

export async function upsertCustomer(customer: ApiCustomer): Promise<ApiCustomer> {
  const res = await apiFetch(`${API_BASE}/customers/`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(customer),
  });
  if (!res.ok) throw new Error(await parseApiError(res, "Failed to save customer"));
  return res.json();
}

export async function searchProducts(query: string): Promise<ApiProduct[]> {
  const res = await apiFetch(`${API_BASE}/products/search?query=${encodeURIComponent(query)}`);
  if (!res.ok) throw new Error(await parseApiError(res, "Failed to fetch products"));
  return res.json();
}

export async function createOfflineOrder(order: OfflineOrderPayload): Promise<{order_id: string}> {
  const res = await apiFetch(`${API_BASE}/orders/offline`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(order),
  });
  if (!res.ok) {
    throw new Error(await parseApiError(res, "Failed to create order"));
  }
  return res.json();
}

export async function fetchOrders(source?: string, search?: string, date?: string): Promise<any[]> {
  const url = new URL(`${API_BASE}/orders/`);
  if (source) url.searchParams.append("source", source);
  if (search) url.searchParams.append("search", search);
  if (date) url.searchParams.append("date", date);
  
  const res = await apiFetch(url.toString());
  if (!res.ok) throw new Error(await parseApiError(res, "Failed to fetch orders"));
  return res.json();
}

export async function fetchOrderById(orderId: string): Promise<any> {
  const res = await apiFetch(`${API_BASE}/orders/${orderId}`);
  if (!res.ok) throw new Error(await parseApiError(res, "Failed to fetch order"));
  return res.json();
}

export async function fetchCompanySettings(): Promise<any> {
  const res = await apiFetch(`${API_BASE}/company-settings/`);
  if (!res.ok) throw new Error(await parseApiError(res, "Failed to fetch company settings"));
  return res.json();
}

export async function markOrderAsPrinted(orderId: string): Promise<void> {
  const res = await apiFetch(`${API_BASE}/orders/${orderId}/print`, {
    method: "PATCH"
  });
  if (!res.ok) throw new Error(await parseApiError(res, "Failed to mark order as printed"));
}

export async function updateOrderShipping(
  orderId: string,
  payload: { courier_name?: string | null; tracking_number?: string | null }
): Promise<{ status: string; order?: any }> {
  const res = await apiFetch(`${API_BASE}/orders/${orderId}/shipping`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await parseApiError(res, "Failed to update order shipping details"));
  return res.json();
}

export async function createCustomProduct(payload: { name: string, price: number, gst_percentage: number }) {
  const res = await apiFetch(`${API_BASE}/products/custom`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
  if (!res.ok) throw new Error(await parseApiError(res, "Failed to create custom product"));
  return res.json();
}

export async function softDeleteOrders(payload: {
  order_ids: string[];
  password?: string;
  reason?: string;
}): Promise<{ status: string; deleted_ids: string[] }> {
  const res = await apiFetch(`${API_BASE}/orders/delete`, {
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
  const res = await apiFetch(`${API_BASE}/orders/restore`, {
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
  const res = await apiFetch(`${API_BASE}/orders/purge`, {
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
  const res = await apiFetch(`${API_BASE}/orders/audit-log?limit=${limit}`);
  if (!res.ok) throw new Error("Failed to fetch deletion audit log");
  return res.json();
}

export async function fetchDefaultBackupDir(): Promise<string> {
  const res = await apiFetch(`${SERVER_BASE}/backup/default-dir`);
  if (!res.ok) throw new Error("Failed to fetch default backup dir");
  const data = await res.json();
  return data.default_dir;
}

export async function triggerBackup(targetDir?: string): Promise<any> {
  const q = targetDir ? `?target_dir=${encodeURIComponent(targetDir)}` : "";
  const res = await apiFetch(`${SERVER_BASE}/backup/trigger${q}`, { method: "POST" });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.detail || "Backup failed");
  return data;
}

export interface AuthStatus {
  password_configured: boolean;
  unlocked: boolean;
  idle_timeout_minutes: number;
  failed_attempts: number;
  retry_after_seconds: number;
}

export async function fetchAuthStatus(): Promise<AuthStatus> {
  const res = await apiFetch(`${API_BASE}/auth/status`);
  if (!res.ok) throw new Error("Failed to fetch auth status");
  return res.json();
}

export async function setupAppPassword(password: string): Promise<{ status: string; recovery_code: string }> {
  const res = await apiFetch(`${API_BASE}/auth/setup`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ password }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.detail || "Failed to set password");
  return data;
}

export async function unlockApp(password: string): Promise<void> {
  const res = await apiFetch(`${API_BASE}/auth/unlock`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ password }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err: any = new Error(data.detail || "Unlock failed");
    err.status = res.status;
    err.retryAfter = Number(res.headers.get("Retry-After") || 0);
    throw err;
  }
}

export async function lockApp(): Promise<void> {
  await apiFetch(`${API_BASE}/auth/lock`, { method: "POST" });
}

export async function changeAppPassword(current_password: string, new_password: string): Promise<void> {
  const res = await apiFetch(`${API_BASE}/auth/change-password`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ current_password, new_password }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.detail || "Failed to change password");
}

export async function recoverAppPassword(
  recovery_code: string,
  new_password: string
): Promise<{ status: string; recovery_code: string }> {
  const res = await apiFetch(`${API_BASE}/auth/recover`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ recovery_code, new_password }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err: any = new Error(data.detail || "Recovery failed");
    err.status = res.status;
    err.retryAfter = Number(res.headers.get("Retry-After") || 0);
    throw err;
  }
  return data;
}

export async function updateIdleTimeout(idle_timeout_minutes: number): Promise<void> {
  const res = await apiFetch(`${API_BASE}/auth/idle-timeout`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ idle_timeout_minutes }),
  });
  if (!res.ok) throw new Error("Failed to update idle timeout");
}

export interface ConnectionCredentialsStatus {
  proxy_url: string;
  has_proxy_token: boolean;
  supabase_url: string;
  has_supabase_anon_key: boolean;
}

export interface BackendConnectionStatus {
  status: "online" | "no_internet" | "unconfigured" | "auth_error" | "error";
  mode: string;
  connected: boolean;
  company_name?: string | null;
  detail: string;
}

export async function fetchConnectionMode(): Promise<string> {
  const res = await apiFetch(`${API_BASE}/company-settings/connection-mode`);
  if (!res.ok) return "unconfigured";
  const data = await res.json();
  return data.mode || "unconfigured";
}

export async function fetchConnectionStatus(): Promise<BackendConnectionStatus> {
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    return {
      status: "no_internet",
      mode: "offline",
      connected: false,
      detail: NO_INTERNET_MESSAGE,
    };
  }
  const res = await apiFetch(`${API_BASE}/company-settings/connection-status`);
  if (!res.ok) {
    return {
      status: "error",
      mode: "unconfigured",
      connected: false,
      detail: await parseApiError(res, "Unable to reach the local billing service"),
    };
  }
  return res.json();
}

export async function getStoredCredentialsStatus(): Promise<ConnectionCredentialsStatus> {
  return invoke<ConnectionCredentialsStatus>("get_connection_credentials_status");
}

export async function saveStoredCredentials(payload: {
  proxyUrl: string;
  proxyToken?: string;
  supabaseUrl?: string;
  supabaseAnonKey?: string;
}): Promise<string> {
  return invoke<string>("save_connection_credentials", {
    proxyUrl: payload.proxyUrl,
    proxyToken: payload.proxyToken || null,
    supabaseUrl: payload.supabaseUrl || null,
    supabaseAnonKey: payload.supabaseAnonKey || null,
  });
}

export interface SidecarStatus {
  spawned: boolean;
  exit_code: number | null;
  last_error: string | null;
  log_path: string;
}

export async function getSidecarStatus(): Promise<SidecarStatus | null> {
  try {
    return await invoke<SidecarStatus>("get_sidecar_status");
  } catch {
    return null;
  }
}

export async function clearStoredCredentials(): Promise<void> {
  await invoke("clear_connection_credentials");
}
