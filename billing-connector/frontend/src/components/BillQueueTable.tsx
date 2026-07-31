import { useEffect, useState } from 'react';
import { getBills, retryFailedBill } from '../lib/tauri-api';
import { Bill } from '../types/bill';

interface BillQueueTableProps {
  refreshTrigger?: number;
  sourceFilter?: 'api' | 'manual';
  selectable?: boolean;
  selectedIds?: Set<string>;
  onSelectionChange?: (id: string, isSelected: boolean) => void;
  onEditAction?: (bill: Bill) => void;
}

export function BillQueueTable({ 
  refreshTrigger = 0, 
  sourceFilter,
  selectable = false,
  selectedIds = new Set(),
  onSelectionChange,
  onEditAction
}: BillQueueTableProps) {
  const [bills, setBills] = useState<Bill[]>([]);
  const [error, setError] = useState<string | null>(null);

  async function fetchBills() {
    try {
      let data = await getBills();
      if (sourceFilter) {
        data = data.filter(b => b.source === sourceFilter);
      }
      // Ensure strict FIFO based on received_at
      const sorted = data.sort((a, b) => new Date(a.received_at).getTime() - new Date(b.received_at).getTime());
      setBills(sorted);
      setError(null);
    } catch (err: any) {
      setError(err?.toString() || 'Failed to load bills');
    }
  }

  useEffect(() => {
    fetchBills();
    const interval = setInterval(fetchBills, 5000);
    return () => clearInterval(interval);
  }, [refreshTrigger, sourceFilter]);

  async function handleRetry(id: string) {
    try {
      await retryFailedBill(id);
      fetchBills();
    } catch (err: any) {
      alert(`Retry failed: ${err?.toString() || 'Unknown error'}`);
    }
  }

  return (
    <div className="card">
      <h2 className="card-title">
        {sourceFilter === 'manual' ? "Today's Manual Bills" : (sourceFilter === 'api' ? "Online Orders" : "Bill Queue")}
        <button className="refresh-btn" onClick={fetchBills}>Refresh</button>
      </h2>
      {error && <div className="global-error">{error}</div>}
      
      <table>
        <thead>
          <tr>
            {selectable && <th style={{ width: 40 }}></th>}
            <th>Source</th>
            <th>Customer</th>
            <th>Total Amount</th>
            <th>Status</th>
            <th>Received At</th>
            {onEditAction && <th>Actions</th>}
          </tr>
        </thead>
        <tbody>
          {bills.length === 0 ? (
            <tr><td colSpan={selectable && onEditAction ? 7 : 6} style={{ textAlign: 'center' }}>No bills in queue</td></tr>
          ) : (
            bills.map(bill => (
              <tr key={bill.id}>
                {selectable && (
                  <td>
                    <input 
                      type="checkbox" 
                      checked={selectedIds.has(bill.id)}
                      onChange={(e) => onSelectionChange?.(bill.id, e.target.checked)}
                    />
                  </td>
                )}
                <td>
                  <span className={`source-tag source-${bill.source}`}>{bill.source}</span>
                </td>
                <td>
                  <div style={{ fontWeight: 600 }}>{bill.customer_name}</div>
                  {bill.customer_phone && <div style={{ fontSize: 12, color: 'oklch(0.5 0.04 55)' }}>{bill.customer_phone}</div>}
                </td>
                <td style={{ fontWeight: 600 }}>{new Intl.NumberFormat('en-IN', { style: 'currency', currency: bill.currency || 'INR' }).format(bill.total_amount)}</td>
                <td>
                  <span className={bill.status === 'failed' ? 'status-failed' : ''}>{bill.status}</span>
                  {bill.status === 'failed' && (
                    <>
                      <span className="error-msg">{bill.error_message}</span>
                      <button className="retry-btn" onClick={() => handleRetry(bill.id)}>Retry</button>
                    </>
                  )}
                </td>
                <td>{new Date(bill.received_at).toLocaleString()}</td>
                {onEditAction && (
                  <td>
                    <button className="secondary" style={{ padding: '4px 8px', fontSize: 12 }} onClick={() => onEditAction(bill)}>Edit</button>
                  </td>
                )}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
