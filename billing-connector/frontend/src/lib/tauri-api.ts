import { invoke } from '@tauri-apps/api/core';
import { Bill, NewBillInput, ConnectionStatus } from '../types/bill';

export async function getBills(filterStatus?: string): Promise<Bill[]> {
  const result = await invoke<Bill[]>('get_bills', { filterStatus });
  // If items come back as JSON string from Rust, parse them safely
  return result.map(bill => ({
    ...bill,
    items: typeof bill.items === 'string' ? JSON.parse(bill.items) : bill.items
  }));
}

export async function addManualBill(input: NewBillInput): Promise<Bill> {
  const bill = await invoke<Bill>('add_manual_bill', { input });
  bill.items = typeof bill.items === 'string' ? JSON.parse(bill.items) : bill.items;
  return bill;
}

export async function retryFailedBill(id: string): Promise<Bill> {
  const bill = await invoke<Bill>('retry_failed_bill', { id });
  bill.items = typeof bill.items === 'string' ? JSON.parse(bill.items) : bill.items;
  return bill;
}

export async function getConnectionStatus(): Promise<ConnectionStatus> {
  return await invoke<ConnectionStatus>('get_connection_status');
}
