import { Bill } from '../../types/bill';

interface PrintSheetA4Props {
  bills: Bill[];
  is4Up: boolean;
}

export function PrintSheetA4({ bills, is4Up }: PrintSheetA4Props) {
  if (bills.length === 0) return null;

  // Split bills into chunks of 4 if 4-up, or chunks of 1 if 1-up
  const chunkSize = is4Up ? 4 : 1;
  const pages = [];
  for (let i = 0; i < bills.length; i += chunkSize) {
    pages.push(bills.slice(i, i + chunkSize));
  }

  return (
    <div className="print-area">
      {pages.map((pageBills, pageIndex) => (
        <div key={pageIndex} className={is4Up ? 'print-sheet-4up' : 'print-sheet-1up'}>
          {pageBills.map((bill) => (
            <div key={bill.id} className="print-quadrant">
              <h2 style={{ fontSize: 18, borderBottom: '1px solid #ccc', paddingBottom: 8, marginBottom: 12 }}>
                Invoice: {bill.id.split('-')[0]}
              </h2>
              <p style={{ margin: '4px 0', fontSize: 12 }}><strong>Date:</strong> {new Date(bill.received_at).toLocaleDateString()}</p>
              <p style={{ margin: '4px 0', fontSize: 12 }}><strong>Customer:</strong> {bill.customer_name}</p>
              <p style={{ margin: '4px 0 16px 0', fontSize: 12 }}><strong>Phone:</strong> {bill.customer_phone || 'N/A'}</p>
              
              <table style={{ fontSize: 12, marginBottom: 16 }}>
                <thead>
                  <tr>
                    <th style={{ padding: '4px 0' }}>Item</th>
                    <th style={{ padding: '4px 0' }}>Qty</th>
                    <th style={{ padding: '4px 0' }}>Price</th>
                  </tr>
                </thead>
                <tbody>
                  {bill.items.map((item, i) => (
                    <tr key={i}>
                      <td style={{ padding: '4px 0' }}>{item.name}</td>
                      <td style={{ padding: '4px 0' }}>{item.qty}</td>
                      <td style={{ padding: '4px 0' }}>{item.price}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div style={{ textAlign: 'right', fontWeight: 'bold', fontSize: 14 }}>
                Total: {new Intl.NumberFormat('en-IN', { style: 'currency', currency: bill.currency || 'INR' }).format(bill.total_amount)}
              </div>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
