
import { useState, useEffect, useCallback, useRef } from 'react';
import { AppShell } from './components/layout/AppShell';
import { PageType } from './components/layout/Sidebar';
import { BillingPage } from './components/billing/BillingPage';
import { OrdersPage } from './components/orders/OrdersPage';
import { BackupPage } from './components/backup/BackupPage';
import { SettingsPage } from './components/settings/SettingsPage';
import { LockScreen } from './components/auth/LockScreen';
import { listen } from '@tauri-apps/api/event';
import { check, Update } from '@tauri-apps/plugin-updater';
import { AuthStatus, BackendConnectionStatus, fetchAuthStatus, fetchConnectionStatus, getSidecarStatus, lockApp, triggerBackup } from './lib/api';

function App() {
  const [activePage, setActivePage] = useState<PageType>('billing');
  const [isClosing, setIsClosing] = useState(false);
  const [authStatus, setAuthStatus] = useState<AuthStatus | null>(null);
  const [startupError, setStartupError] = useState<string | null>(null);
  const [startupHint, setStartupHint] = useState("Starting Lilviaa Billing...");
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [idleTimeoutMinutes, setIdleTimeoutMinutes] = useState(10);
  const [startupUpdate, setStartupUpdate] = useState<Update | null>(null);
  const [connectionStatus, setConnectionStatus] = useState<BackendConnectionStatus | null>(null);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [reconnectTick, setReconnectTick] = useState(0);
  const [lastBackupTime, setLastBackupTime] = useState<number | null>(() => {
    const saved = localStorage.getItem("lilviaa_last_backup_time");
    return saved ? parseInt(saved, 10) : null;
  });

  const idleTimerRef = useRef<number | null>(null);

  const loadAuthState = useCallback(async () => {
    setStartupError(null);
    setStartupHint("Starting Lilviaa Billing...");
    let lastErrMsg = "Unable to reach the local billing service.";

    for (let attempt = 0; attempt < 90; attempt++) {
      if (attempt === 10) {
        setStartupHint("Starting local billing service (first launch may take 15–30 seconds)...");
      }
      try {
        const status = await fetchAuthStatus();
        setAuthStatus(status);
        setIdleTimeoutMinutes(status.idle_timeout_minutes ?? 10);
        setIsUnlocked(status.password_configured ? status.unlocked : false);
        return;
      } catch (err: any) {
        lastErrMsg = err?.message || lastErrMsg;
        const sidecar = await getSidecarStatus();
        if (sidecar && (sidecar.exit_code !== null || sidecar.last_error)) {
          const reason = sidecar.last_error || `Background service exited with code ${sidecar.exit_code}.`;
          setStartupError(
            `${reason} (Check antivirus/Windows Defender or inspect log: ${sidecar.log_path})`
          );
          return;
        }
        await new Promise(r => setTimeout(r, 500));
      }
    }

    const finalSidecar = await getSidecarStatus();
    const logInfo = finalSidecar?.log_path ? ` Log: ${finalSidecar.log_path}` : "";
    setStartupError(`Timed out waiting for the local billing service (${lastErrMsg}).${logInfo}`);
  }, []);

  useEffect(() => {
    loadAuthState();
  }, [loadAuthState]);

  const handleLockNow = useCallback(async () => {
    try {
      await lockApp();
    } catch (e) {
      console.error("Lock error:", e);
    }
    setIsUnlocked(false);
    setAuthStatus(prev => (prev ? { ...prev, password_configured: true, unlocked: false } : prev));
  }, []);

  // Configurable idle auto-lock
  useEffect(() => {
    if (!isUnlocked || idleTimeoutMinutes <= 0) {
      if (idleTimerRef.current) window.clearTimeout(idleTimerRef.current);
      return;
    }

    const resetTimer = () => {
      if (idleTimerRef.current) window.clearTimeout(idleTimerRef.current);
      idleTimerRef.current = window.setTimeout(() => {
        handleLockNow();
      }, idleTimeoutMinutes * 60 * 1000);
    };

    const events = ['mousemove', 'keydown', 'mousedown', 'touchstart', 'scroll'];
    events.forEach(ev => window.addEventListener(ev, resetTimer, { passive: true }));
    resetTimer();

    return () => {
      if (idleTimerRef.current) window.clearTimeout(idleTimerRef.current);
      events.forEach(ev => window.removeEventListener(ev, resetTimer));
    };
  }, [isUnlocked, idleTimeoutMinutes, handleLockNow]);

  const refreshConnection = useCallback(async () => {
    try {
      const st = await fetchConnectionStatus();
      setConnectionStatus(st);
      if (st.connected) {
        setReconnectTick(t => t + 1);
      }
    } catch {
      // ignore
    }
  }, []);

  // Track browser/OS online & offline events and re-verify backend connection
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      if (isUnlocked) refreshConnection();
    };
    const handleOffline = () => {
      setIsOnline(false);
      setConnectionStatus({
        status: 'no_internet',
        mode: 'offline',
        connected: false,
        detail: 'No internet connection. Please connect to the internet and try again.',
      });
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [isUnlocked, refreshConnection]);

  // Check live Supabase/proxy connection & silent update check after unlock
  useEffect(() => {
    if (!isUnlocked) return;
    refreshConnection();
    check()
      .then(update => {
        if (update) setStartupUpdate(update);
      })
      .catch(() => {
        // Silent ignore when offline or releases repo not yet published
      });
  }, [isUnlocked, refreshConnection]);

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
        await triggerBackup(savedDir);
        const now = Date.now();
        setLastBackupTime(now);
        localStorage.setItem("lilviaa_last_backup_time", now.toString());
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

  if (!authStatus) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-cream p-6 text-cocoa">
        {startupError ? (
          <div className="w-full max-w-md rounded-3xl border border-red-200 bg-white p-8 text-center shadow-xl">
            <h2 className="mb-2 font-serif text-xl font-bold text-red-700">Failed to Start Billing Service</h2>
            <p className="mb-5 text-xs text-cocoa/80 break-words">{startupError}</p>
            <button
              onClick={loadAuthState}
              className="rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90"
            >
              Retry Startup
            </button>
          </div>
        ) : (
          <div className="text-center">
            <div className="mx-auto mb-4 h-10 w-10 animate-spin rounded-full border-4 border-sand border-t-primary" />
            <p className="text-sm font-semibold">{startupHint}</p>
          </div>
        )}
      </div>
    );
  }

  return (
    <>
      {!isUnlocked ? (
        <LockScreen
          passwordConfigured={authStatus.password_configured}
          initialRetryAfter={authStatus.retry_after_seconds}
          onUnlocked={() => {
            setAuthStatus(prev => (prev ? { ...prev, password_configured: true, unlocked: true } : prev));
            setIsUnlocked(true);
          }}
        />
      ) : (
        <AppShell
          activePage={activePage}
          onNavigate={setActivePage}
          lastBackupTime={lastBackupTime}
          onLockNow={handleLockNow}
          updateAvailable={Boolean(startupUpdate)}
          connectionStatus={connectionStatus}
          isOnline={isOnline}
          onRetryConnection={refreshConnection}
        >
          {activePage === 'billing' && <BillingPage key={`billing-${reconnectTick}`} onOpenSettings={() => setActivePage('settings')} />}
          {activePage === 'offline-orders' && <OrdersPage key={`offline-${reconnectTick}`} defaultFilter="offline" />}
          {activePage === 'website-orders' && <OrdersPage key={`online-${reconnectTick}`} defaultFilter="online" />}
          {activePage === 'backup' && <BackupPage />}
          {activePage === 'settings' && (
            <SettingsPage
              idleTimeoutMinutes={idleTimeoutMinutes}
              onIdleTimeoutChange={setIdleTimeoutMinutes}
              onLockNow={handleLockNow}
              startupUpdate={startupUpdate}
              onConnectionStatusChange={setConnectionStatus}
            />
          )}
        </AppShell>
      )}
      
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
