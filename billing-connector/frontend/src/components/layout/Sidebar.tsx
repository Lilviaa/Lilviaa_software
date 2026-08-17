import logoUrl from '../../assets/Picsart_26-07-04_12-25-47-887.png';
import { Receipt, Store, Globe, Database, Clock } from 'lucide-react';
import { useState, useEffect } from 'react';

export type PageType = 'billing' | 'offline-orders' | 'website-orders' | 'backup';

interface SidebarProps {
  activePage: PageType;
  onNavigate: (page: PageType) => void;
  lastBackupTime?: number | null;
}

export function Sidebar({ activePage, onNavigate, lastBackupTime }: SidebarProps) {

  const [mins, setMins] = useState(0);

  useEffect(() => {
    if (!lastBackupTime) return;
    const interval = setInterval(() => {
      setMins(Math.floor((Date.now() - lastBackupTime) / 60000));
    }, 60000);
    setMins(Math.floor((Date.now() - lastBackupTime) / 60000));
    return () => clearInterval(interval);
  }, [lastBackupTime]);

  const navItems: { id: PageType; label: string; icon: React.ElementType }[] = [
    { id: 'billing', label: 'Billing', icon: Receipt },
    { id: 'offline-orders', label: 'Offline Orders', icon: Store },
    { id: 'website-orders', label: 'Website Orders', icon: Globe },
    { id: 'backup', label: 'Backup', icon: Database },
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
              className={`flex items-center gap-3 rounded-2xl px-4 py-3 text-sm font-semibold transition-colors ${
                isActive 
                  ? 'bg-primary/10 text-primary' 
                  : 'text-cocoa/70 hover:bg-cream hover:text-cocoa'
              }`}
            >
              <Icon className="h-5 w-5" />
              {item.label}
            </button>
          );
        })}

      </nav>
      
      <div className={`mt-auto flex items-center justify-center gap-2 rounded-xl p-3 text-xs font-medium border ${lastBackupTime ? 'bg-green-50 text-green-700 border-green-100' : 'bg-gray-50 text-gray-500 border-gray-200'}`}>
        <Clock className="h-3 w-3" />
        <span>
          {!lastBackupTime 
            ? "Waiting for auto-save..." 
            : mins === 0 
              ? "Last saved: Just now" 
              : `Last saved: ${mins} min${mins > 1 ? 's' : ''} ago`}
        </span>
      </div>
    </div>

  );
}
