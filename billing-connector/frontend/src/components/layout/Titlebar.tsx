import { getCurrentWindow } from '@tauri-apps/api/window';
import { Minus, Square, X } from 'lucide-react';
import logoUrl from '../../assets/Picsart_26-07-04_12-25-47-887.png';

const appWindow = getCurrentWindow();

export function Titlebar() {
  return (
    <div className="h-10 bg-white border-b border-sand flex justify-between items-center select-none shadow-sm z-[100] print:hidden">
      
      {/* Drag region covering the logo and title */}
      <div data-tauri-drag-region className="flex items-center gap-2 pl-3 h-full cursor-default">
        <img src={logoUrl} alt="Logo" className="h-5 w-auto object-contain pointer-events-none" />
        <span className="text-xs font-semibold text-cocoa/80 pointer-events-none">Lilviaa Billing</span>
      </div>

      {/* Main drag region filling the center */}
      <div data-tauri-drag-region className="flex-1 h-full cursor-default" />

      {/* Buttons (no drag region here!) */}
      <div className="flex h-full">
        <button 
          className="inline-flex justify-center items-center w-12 h-full hover:bg-black/5 text-cocoa/70 transition-colors" 
          onClick={() => appWindow.minimize()}
        >
          <Minus className="w-4 h-4" />
        </button>
        <button 
          className="inline-flex justify-center items-center w-12 h-full hover:bg-black/5 text-cocoa/70 transition-colors" 
          onClick={() => appWindow.toggleMaximize()}
        >
          <Square className="w-3.5 h-3.5" />
        </button>
        <button 
          className="inline-flex justify-center items-center w-12 h-full hover:bg-red-500 hover:text-white text-cocoa/70 transition-colors" 
          onClick={() => appWindow.close()}
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
