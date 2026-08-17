import { ReactNode, useState, useEffect } from 'react';
import { Sidebar, PageType } from './Sidebar';
import { Titlebar } from './Titlebar';

interface AppShellProps {
  activePage: PageType;
  onNavigate: (page: PageType) => void;
  children: ReactNode;
  lastBackupTime?: number | null;
}


export function AppShell({ activePage, onNavigate, children, lastBackupTime }: AppShellProps) {
  return (
    <div className="flex flex-col h-screen w-full overflow-hidden">
      <Titlebar />
      <div className="flex flex-1 w-full bg-cream overflow-hidden relative">
      <Sidebar activePage={activePage} onNavigate={onNavigate} lastBackupTime={lastBackupTime} />
      <main className="flex-1 overflow-auto p-8">
        {children}
      </main>
      </div>
    </div>
  );
}
