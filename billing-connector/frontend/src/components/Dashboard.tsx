import { useState } from 'react';
import { ConnectionStatusBadge } from './ConnectionStatusBadge';
import { BillQueueTable } from './BillQueueTable';
import { ManualEntryForm } from './ManualEntryForm';

export function Dashboard() {
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  const triggerRefresh = () => {
    setRefreshTrigger(prev => prev + 1);
  };

  return (
    <div className="dashboard">
      <div className="header">
        <h1 style={{ margin: 0, fontSize: 24 }}>Billing Connector</h1>
        <ConnectionStatusBadge />
      </div>

      <div className="content-grid">
        <ManualEntryForm onBillAdded={triggerRefresh} />
        <BillQueueTable refreshTrigger={refreshTrigger} />
      </div>
    </div>
  );
}
