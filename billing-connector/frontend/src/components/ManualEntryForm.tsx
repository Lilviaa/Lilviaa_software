import { useState } from 'react';
import { addManualBill } from '../lib/tauri-api';
import { BillItem } from '../types/bill';

export function ManualEntryForm({ onBillAdded }: { onBillAdded: () => void }) {
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [items, setItems] = useState<BillItem[]>([{ name: '', qty: 1, price: 0 }]);
  const [totalAmount, setTotalAmount] = useState<number | ''>('');
  
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isFormValid = customerName.trim() !== '' && items.length > 0 && typeof totalAmount === 'number' && totalAmount > 0;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!isFormValid) return;

    setIsSubmitting(true);
    setError(null);
    setSuccess(false);

    try {
      await addManualBill({
        customer_name: customerName,
        customer_phone: customerPhone.trim() || null,
        items,
        total_amount: totalAmount as number,
        currency: 'INR'
      });
      
      // clear form
      setCustomerName('');
      setCustomerPhone('');
      setItems([{ name: '', qty: 1, price: 0 }]);
      setTotalAmount('');
      setSuccess(true);
      
      onBillAdded();
    } catch (err: any) {
      setError(err?.toString() || 'Failed to add manual bill');
    } finally {
      setIsSubmitting(false);
    }
  }

  function updateItem(index: number, field: keyof BillItem, value: any) {
    const newItems = [...items];
    newItems[index] = { ...newItems[index], [field]: value };
    setItems(newItems);
  }

  function removeItem(index: number) {
    setItems(items.filter((_, i) => i !== index));
  }

  return (
    <div className="card">
      <h2>Manual Entry (Offline)</h2>
      
      {error && <div className="global-error">{error}</div>}
      {success && <div className="success-msg">Bill added to queue successfully!</div>}
      
      <form onSubmit={handleSubmit}>
        <div className="form-group">
          <label>Customer Name *</label>
          <input type="text" value={customerName} onChange={e => setCustomerName(e.target.value)} required />
        </div>
        
        <div className="form-group">
          <label>Customer Phone</label>
          <input type="text" value={customerPhone} onChange={e => setCustomerPhone(e.target.value)} />
        </div>

        <div className="items-section">
          <label>Items</label>
          {items.map((item, i) => (
            <div className="item-row" key={i}>
              <input type="text" placeholder="Item Name" value={item.name} onChange={e => updateItem(i, 'name', e.target.value)} required />
              <input type="number" placeholder="Qty" min="1" value={item.qty} onChange={e => updateItem(i, 'qty', parseInt(e.target.value))} required />
              <input type="number" placeholder="Price" min="0" step="0.01" value={item.price} onChange={e => updateItem(i, 'price', parseFloat(e.target.value))} required />
              {items.length > 1 && (
                <button type="button" className="remove-btn" onClick={() => removeItem(i)}>X</button>
              )}
            </div>
          ))}
          <button type="button" onClick={() => setItems([...items, { name: '', qty: 1, price: 0 }])} style={{ fontSize: 12, padding: '4px 8px' }}>+ Add Item</button>
        </div>

        <div className="form-group">
          <label>Total Amount (INR) *</label>
          <input type="number" step="0.01" min="0.01" value={totalAmount} onChange={e => setTotalAmount(e.target.value === '' ? '' : parseFloat(e.target.value))} required />
        </div>

        <button type="submit" disabled={!isFormValid || isSubmitting}>
          {isSubmitting ? 'Adding...' : 'Add Bill to Queue'}
        </button>
      </form>
    </div>
  );
}
