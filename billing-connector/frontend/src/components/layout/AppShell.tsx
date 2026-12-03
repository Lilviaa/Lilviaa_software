import { ReactNode } from 'react';
import { Sidebar, PageType } from './Sidebar';
import { Titlebar } from './Titlebar';

interface AppShellProps {
  activePage: PageType;
  onNavigate: (page: PageType) => void;
  children: ReactNode;
  lastBackupTime?: number | null;
  onLockNow?: () => void;
  updateAvailable?: boolean;
}


export function AppShell({ activePage, onNavigate, children, lastBackupTime, onLockNow, updateAvailable }: AppShellProps) {
  return (
    <div className="flex flex-col h-screen w-full overflow-hidden">
      <Titlebar />
      <div className="flex flex-1 w-full bg-cream overflow-hidden relative">
      <Sidebar activePage={activePage} onNavigate={onNavigate} lastBackupTime={lastBackupTime} onLockNow={onLockNow} updateAvailable={updateAvailable} />
      <main className="flex-1 overflow-auto p-8">
        {children}
      </main>
      </div>
    </div>
  );
}
