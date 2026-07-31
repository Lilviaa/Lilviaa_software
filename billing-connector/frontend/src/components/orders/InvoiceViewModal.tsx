import { Bill } from '../../types/bill';

interface InvoiceViewModalProps {
  bill: Bill;
  onClose: () => void;
}

export function InvoiceViewModal({ bill, onClose }: InvoiceViewModalProps) {
  // We won't build a complex form here to save time, but we could if needed. 
  // For now, this is primarily a viewer as per original prompt, and "Edit" action triggers local state edit.
  // We'll keep it read-only for now, and implement the local-edit separately if required, or just show the details.
  return (
    <div style={{
      position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
      backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center',
      zIndex: 1000
    }} className="no-print" onClick={onClose}>
      <div className="card" style={{ width: 500, maxHeight: '80vh', overflowY: 'auto' }} onClick={e => e.stopPropagation()}>
        <h2 className="card-title">Invoice Details: {bill.id.split('-')[0]}</h2>
        
        <div style={{ marginBottom: 20 }}>
          <p><strong>Customer:</strong> {bill.customer_name}</p>
          <p><strong>Phone:</strong> {bill.customer_phone || 'N/A'}</p>
          <p><strong>Date:</strong> {new Date(bill.received_at).toLocaleString()}</p>
          <p><strong>Status:</strong> {bill.status}</p>
        </div>

        <table style={{ marginBottom: 20 }}>
          <thead>
            <tr>
              <th>Item</th>
              <th>Qty</th>
              <th>Price</th>
              <th>Total</th>
            </tr>
          </thead>
          <tbody>
            {bill.items.map((item, i) => (
              <tr key={i}>
                <td>{item.name}</td>
                <td>{item.qty}</td>
                <td>{item.price}</td>
                <td>{(item.qty * item.price).toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div style={{ textAlign: 'right', fontSize: 18, fontWeight: 'bold' }}>
          Total: {new Intl.NumberFormat('en-IN', { style: 'currency', currency: bill.currency || 'INR' }).format(bill.total_amount)}
        </div>

        <div style={{ marginTop: 24, display: 'flex', justifyContent: 'flex-end' }}>
          <button onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  );
}
