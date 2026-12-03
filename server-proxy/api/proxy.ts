import type { IncomingMessage, ServerResponse } from "node:http";
import crypto from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const ALLOWED_TABLES = new Set([
  "orders",
  "order_items",
  "products",
  "product_variants",
  "product_images",
  "categories",
  "company_settings",
  "offline_customers",
  "offline_orders",
  "offline_order_items",
  "online_orders",
  "online_order_items",
  "payment_transactions",
  "users",
  "user_profiles",
  "cart_items",
  "cms_sections",
  "maintenance_mode",
  "website_settings",
  "pages",
]);

const ALLOWED_RPCS = new Set(["create_offline_order"]);

type FilterOp =
  | { type: "eq" | "gt" | "gte" | "lte" | "ilike"; column: string; value: unknown }
  | { type: "in"; column: string; values: unknown[] }
  | { type: "or"; expr: string };

interface ProxyPayload {
  kind: "table" | "rpc";
  table?: string;
  action?: "select" | "insert" | "update" | "upsert" | "delete";
  columns?: string;
  data?: unknown;
  onConflict?: string;
  filters?: FilterOp[];
  order?: { column: string; ascending: boolean } | null;
  limit?: number | null;
  single?: boolean;
  rpcName?: string;
  rpcParams?: Record<string, unknown>;
}

function timingSafeEqualStr(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

async function readJsonBody(req: IncomingMessage): Promise<ProxyPayload> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

function sendJson(res: ServerResponse, status: number, body: unknown) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json");
  res.end(JSON.stringify(body));
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  if (req.method !== "POST") {
    return sendJson(res, 405, { error: "Method not allowed" });
  }

  const expectedToken = process.env.DESKTOP_API_TOKEN;
  const supabaseUrl = process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!expectedToken || !supabaseUrl || !serviceKey) {
    return sendJson(res, 500, { error: "Server proxy is not configured" });
  }

  const authHeader = req.headers.authorization || "";
  const provided = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  if (!provided || !timingSafeEqualStr(provided, expectedToken)) {
    return sendJson(res, 401, { error: "Unauthorized" });
  }

  let payload: ProxyPayload;
  try {
    payload = await readJsonBody(req);
  } catch {
    return sendJson(res, 400, { error: "Invalid JSON body" });
  }

  const supabase = createClient(supabaseUrl, serviceKey);

  if (payload.kind === "rpc") {
    if (!payload.rpcName || !ALLOWED_RPCS.has(payload.rpcName)) {
      return sendJson(res, 403, { error: "RPC not allowed" });
    }
    const { data, error } = await supabase.rpc(payload.rpcName, payload.rpcParams || {});
    if (error) return sendJson(res, 400, { error: error.message });
    return sendJson(res, 200, { data });
  }

  if (payload.kind !== "table" || !payload.table || !ALLOWED_TABLES.has(payload.table)) {
    return sendJson(res, 403, { error: "Table not allowed" });
  }

  let query: any = supabase.from(payload.table);
  switch (payload.action) {
    case "select":
      query = query.select(payload.columns || "*");
      break;
    case "insert":
      query = query.insert(payload.data);
      break;
    case "update":
      query = query.update(payload.data);
      break;
    case "upsert":
      query = query.upsert(payload.data, payload.onConflict ? { onConflict: payload.onConflict } : undefined);
      break;
    case "delete":
      query = query.delete();
      break;
    default:
      return sendJson(res, 400, { error: "Invalid table action" });
  }

  for (const f of payload.filters || []) {
    if (f.type === "eq") query = query.eq(f.column, f.value);
    else if (f.type === "gt") query = query.gt(f.column, f.value);
    else if (f.type === "gte") query = query.gte(f.column, f.value);
    else if (f.type === "lte") query = query.lte(f.column, f.value);
    else if (f.type === "ilike") query = query.ilike(f.column, String(f.value));
    else if (f.type === "in") query = query.in(f.column, f.values);
    else if (f.type === "or") query = query.or(f.expr);
  }

  if (payload.order) {
    query = query.order(payload.order.column, { ascending: payload.order.ascending });
  }
  if (typeof payload.limit === "number") {
    query = query.limit(payload.limit);
  }
  if (payload.single) {
    query = query.single();
  }

  const { data, error } = await query;
  if (error) return sendJson(res, 400, { error: error.message });
  return sendJson(res, 200, { data });
}
