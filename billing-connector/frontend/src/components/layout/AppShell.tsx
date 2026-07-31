import { ReactNode } from 'react';
import { Sidebar, PageType } from './Sidebar';

interface AppShellProps {
  activePage: PageType;
  onNavigate: (page: PageType) => void;
  children: ReactNode;
}

export function AppShell({ activePage, onNavigate, children }: AppShellProps) {
  return (
    <div className="flex h-screen w-full bg-cream overflow-hidden">
      <Sidebar activePage={activePage} onNavigate={onNavigate} />
      <main className="flex-1 overflow-auto p-8">
        {children}
      </main>
    </div>
  );
}
