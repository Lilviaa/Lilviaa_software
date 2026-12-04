import logoUrl from '../../assets/Picsart_26-07-04_12-25-47-887.png';
import { Receipt, Store, Globe, Database, Clock, Settings, Lock, Wifi, WifiOff } from 'lucide-react';
import { useState, useEffect } from 'react';
import { getVersion } from '@tauri-apps/api/app';
import type { BackendConnectionStatus } from '../../lib/api';

export type PageType = 'billing' | 'offline-orders' | 'website-orders' | 'backup' | 'settings';

interface SidebarProps {
  activePage: PageType;
  onNavigate: (page: PageType) => void;
  lastBackupTime?: number | null;
  onLockNow?: () => void;
  updateAvailable?: boolean;
  connectionStatus?: BackendConnectionStatus | null;
  isOnline?: boolean;
}

export function Sidebar({ activePage, onNavigate, lastBackupTime, onLockNow, updateAvailable, connectionStatus, isOnline = true }: SidebarProps) {

  const [mins, setMins] = useState(0);
  const [appVersion, setAppVersion] = useState('1.1.0');

  useEffect(() => {
    getVersion().then(setAppVersion).catch(() => {});
  }, []);

  useEffect(() => {
    if (!lastBackupTime) return;
    const interval = setInterval(() => {
      setMins(Math.floor((Date.now() - lastBackupTime) / 60000));
    }, 60000);
    setMins(Math.floor((Date.now() - lastBackupTime) / 60000));
    return () => clearInterval(interval);
  }, [lastBackupTime]);

  const navItems: { id: PageType; label: string; icon: React.ElementType; badge?: boolean }[] = [
    { id: 'billing', label: 'Billing', icon: Receipt },
    { id: 'offline-orders', label: 'Offline Orders', icon: Store },
    { id: 'website-orders', label: 'Website Orders', icon: Globe },
    { id: 'backup', label: 'Backup', icon: Database },
    { id: 'settings', label: 'Settings', icon: Settings, badge: updateAvailable },
  ];

  return (
    <div className="flex w-64 flex-col border-r border-sand bg-white px-4 py-8 shadow-sm print:hidden">
      <div className="mb-10 px-4">
        <img src={logoUrl} alt="Lilviaa Logo" className="h-12 w-auto object-contain" />
      </div>
      
      <nav className="flex flex-col gap-2">
        {navItems.map(item => {
          const Icon = item.icon;
          const isActive = activePage === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onNavigate(item.id)}
              className={`flex items-center justify-between rounded-2xl px-4 py-3 text-sm font-semibold transition-colors ${
                isActive 
                  ? 'bg-primary/10 text-primary' 
                  : 'text-cocoa/70 hover:bg-cream hover:text-cocoa'
              }`}
            >
              <span className="flex items-center gap-3">
                <Icon className="h-5 w-5" />
                {item.label}
              </span>
              {item.badge && (
                <span className="h-2.5 w-2.5 rounded-full bg-primary" title="Update available" />
              )}
            </button>
          );
        })}

      </nav>
      
      <div className="mt-auto flex flex-col gap-2">
        <button
          onClick={() => onNavigate('settings')}
          title={connectionStatus?.detail || 'Check Server Connection'}
          className={`flex items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold border transition-colors ${
            !isOnline || connectionStatus?.status === 'no_internet'
              ? 'bg-red-50 text-red-700 border-red-200 hover:bg-red-100'
              : connectionStatus?.connected
              ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
              : connectionStatus?.mode === 'unconfigured'
              ? 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
              : 'bg-red-50 text-red-700 border-red-200 hover:bg-red-100'
          }`}
        >
          {isOnline && connectionStatus?.connected ? (
            <Wifi className="h-3.5 w-3.5 shrink-0" />
          ) : (
            <WifiOff className="h-3.5 w-3.5 shrink-0" />
          )}
          <span className="truncate">
            {!isOnline || connectionStatus?.status === 'no_internet'
              ? 'No Internet Connection'
              : connectionStatus?.connected
              ? 'Connected Online'
              : connectionStatus?.mode === 'unconfigured'
              ? 'Setup Server Connection'
              : connectionStatus?.status === 'auth_error'
              ? 'Token / Auth Error'
              : 'Connection Offline'}
          </span>
        </button>

        {onLockNow && (
          <button
            onClick={onLockNow}
            className="flex items-center justify-center gap-2 rounded-xl border border-sand bg-cream px-3 py-2 text-xs font-semibold text-cocoa hover:bg-sand/40 transition-colors"
          >
            <Lock className="h-3.5 w-3.5" />
            <span>Lock App</span>
          </button>
        )}

        <div className={`flex items-center justify-center gap-2 rounded-xl p-3 text-xs font-medium border ${lastBackupTime ? 'bg-green-50 text-green-700 border-green-100' : 'bg-gray-50 text-gray-500 border-gray-200'}`}>
          <Clock className="h-3 w-3" />
          <span>
            {!lastBackupTime 
              ? "Waiting for auto-save..." 
              : mins === 0 
                ? "Last saved: Just now" 
                : `Last saved: ${mins} min${mins > 1 ? 's' : ''} ago`}
          </span>
        </div>

        <div className="text-center text-[11px] font-semibold text-cocoa/45">
          Lilviaa Billing v{appVersion}
        </div>
      </div>
    </div>

  );
}
