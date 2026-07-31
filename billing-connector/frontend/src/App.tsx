import { useState } from 'react';
import { AppShell } from './components/layout/AppShell';
import { PageType } from './components/layout/Sidebar';
import { BillingPage } from './components/billing/BillingPage';
import { OrdersPage } from './components/orders/OrdersPage';
import { BackupPage } from './components/backup/BackupPage';

function App() {
  const [activePage, setActivePage] = useState<PageType>('billing');

  return (
    <AppShell activePage={activePage} onNavigate={setActivePage}>
      {activePage === 'billing' && <BillingPage />}
      {activePage === 'orders' && <OrdersPage />}
      {activePage === 'backup' && <BackupPage />}
    </AppShell>
  );
}

export default App;
