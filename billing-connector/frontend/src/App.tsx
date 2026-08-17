
import { useState, useEffect } from 'react';
import { AppShell } from './components/layout/AppShell';
import { PageType } from './components/layout/Sidebar';
import { BillingPage } from './components/billing/BillingPage';
import { OrdersPage } from './components/orders/OrdersPage';
import { BackupPage } from './components/backup/BackupPage';
import { listen } from '@tauri-apps/api/event';

function App() {
  const [activePage, setActivePage] = useState<PageType>('billing');
  const [isClosing, setIsClosing] = useState(false);
  const [lastBackupTime, setLastBackupTime] = useState<number | null>(() => {
    const saved = localStorage.getItem("lilviaa_last_backup_time");
    return saved ? parseInt(saved, 10) : null;
  });

  useEffect(() => {
    const handleManualBackup = () => {
      const now = Date.now();
      setLastBackupTime(now);
      localStorage.setItem("lilviaa_last_backup_time", now.toString());
    };
    window.addEventListener('manual-backup-triggered', handleManualBackup);

    const backupInterval = setInterval(async () => {
      try {
        const savedDir = localStorage.getItem("lilviaa_backup_dir") || "";
        const url = `http://localhost:8001/backup/trigger?target_dir=${encodeURIComponent(savedDir)}`;
        const res = await fetch(url, { method: 'POST' });
        if (res.ok) {
          const now = Date.now();
          setLastBackupTime(now);
          localStorage.setItem("lilviaa_last_backup_time", now.toString());
        }
      } catch (e) {
        console.error("Auto-backup failed:", e);
      }
    }, 3600000); // 1 hour

    return () => {
      clearInterval(backupInterval);
      window.removeEventListener('manual-backup-triggered', handleManualBackup);
    };
  }, []);

  useEffect(() => {
    const setupListener = async () => {
      const unlisten = await listen('app-closing', () => {
        setIsClosing(true);
      });
      return unlisten;
    };
    
    let unlistenFn: () => void;
    setupListener().then(fn => { unlistenFn = fn; });
    
    return () => {
      if (unlistenFn) unlistenFn();
    };
  }, []);

  return (
    <>
      <AppShell activePage={activePage} onNavigate={setActivePage} lastBackupTime={lastBackupTime}>
        {activePage === 'billing' && <BillingPage />}
        {activePage === 'offline-orders' && <OrdersPage defaultFilter="offline" />}
        {activePage === 'website-orders' && <OrdersPage defaultFilter="online" />}
        {activePage === 'backup' && <BackupPage />}
      </AppShell>
      
      {isClosing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
          <div className="rounded-2xl bg-white p-10 text-center shadow-2xl flex flex-col items-center">
            <div className="mb-6 h-12 w-12 animate-spin rounded-full border-4 border-slate-200 border-t-amber-800" />
            <h2 className="text-2xl font-bold text-slate-800">Saving Backup...</h2>
            <p className="text-slate-600 mt-2 max-w-xs">Please wait a few seconds while we secure your local database.</p>
          </div>
        </div>
      )}
    </>
  );
}

export default App;
