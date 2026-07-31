export interface BillItem {
  name: string;
  qty: number;
  price: number;
}

export interface Bill {
  id: string;
  source_id: string | null;
  source: 'api' | 'manual';
  status: 'queued' | 'processing' | 'completed' | 'failed';
  customer_name: string;
  customer_phone: string | null;
  items: BillItem[];
  total_amount: number;
  currency: string;
  raw_payload: string | null;
  created_at: string;
  received_at: string;
  synced_at: string | null;
  error_message: string | null;
}

export interface NewBillInput {
  customer_name: string;
  customer_phone: string | null;
  items: BillItem[];
  total_amount: number;
  currency: string;
}

export interface ConnectionStatus {
  connected: boolean;
  mode: 'websocket' | 'polling' | 'offline';
  last_sync: string | null;
}
