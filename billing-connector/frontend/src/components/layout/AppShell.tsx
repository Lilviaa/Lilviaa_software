import { ReactNode } from 'react';
import { WifiOff, RefreshCw } from 'lucide-react';
import { Sidebar, PageType } from './Sidebar';
import { Titlebar } from './Titlebar';
import type { BackendConnectionStatus } from '../../lib/api';

interface AppShellProps {
  activePage: PageType;
  onNavigate: (page: PageType) => void;
  children: ReactNode;
  lastBackupTime?: number | null;
  onLockNow?: () => void;
  updateAvailable?: boolean;
  connectionStatus?: BackendConnectionStatus | null;
  isOnline?: boolean;
  onRetryConnection?: () => void;
}


export function AppShell({
  activePage,
  onNavigate,
  children,
  lastBackupTime,
  onLockNow,
  updateAvailable,
  connectionStatus,
  isOnline = true,
  onRetryConnection,
}: AppShellProps) {
  const showNoInternetBanner = !isOnline || connectionStatus?.status === 'no_internet';

  return (
    <div className="flex flex-col h-screen w-full overflow-hidden">
      <Titlebar />
      <div className="flex flex-1 w-full bg-cream overflow-hidden relative">
      <Sidebar
        activePage={activePage}
        onNavigate={onNavigate}
        lastBackupTime={lastBackupTime}
        onLockNow={onLockNow}
        updateAvailable={updateAvailable}
        connectionStatus={connectionStatus}
        isOnline={isOnline}
      />
      <main className="flex-1 overflow-auto p-8 flex flex-col">
        {showNoInternetBanner && (
          <div className="mb-5 flex items-center justify-between gap-4 rounded-2xl border border-red-200 bg-red-50 px-5 py-3 text-sm text-red-800 shadow-sm print:hidden">
            <div className="flex items-center gap-3">
              <WifiOff className="h-5 w-5 shrink-0 text-red-600" />
              <div>
                <span className="font-bold">No Internet Connection: </span>
                <span>You are offline. Connect to Wi-Fi or your network to search products, load orders, or save bills.</span>
              </div>
            </div>
            {onRetryConnection && (
              <button
                onClick={onRetryConnection}
                className="inline-flex items-center gap-1.5 rounded-xl border border-red-300 bg-white px-3 py-1.5 text-xs font-bold text-red-700 hover:bg-red-100 shrink-0"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Retry Connection
              </button>
            )}
          </div>
        )}
        <div className="flex-1 min-h-0">{children}</div>
      </main>
      </div>
    </div>
  );
}
