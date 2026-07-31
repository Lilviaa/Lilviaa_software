import * as React from "react"
import { cn } from "../../lib/utils"
import { X } from "lucide-react"

export interface DrawerProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
}

export function Drawer({ isOpen, onClose, title, children }: DrawerProps) {
  if (!isOpen) return null;

  return (
    <>
      <div 
        className="fixed inset-0 z-40 bg-cocoa/20 backdrop-blur-sm transition-opacity"
        onClick={onClose}
      />
      <div 
        className={cn(
          "fixed inset-y-0 right-0 z-50 w-full max-w-md transform bg-cream p-6 shadow-2xl transition-transform duration-300 ease-in-out sm:w-[400px]",
          isOpen ? "translate-x-0" : "translate-x-full"
        )}
      >
        <div className="flex items-center justify-between mb-6">
          {title && <h2 className="text-xl font-serif font-semibold text-cocoa">{title}</h2>}
          <button 
            onClick={onClose}
            className="rounded-full p-2 text-cocoa/50 hover:bg-sand hover:text-cocoa transition-colors"
          >
            <X size={20} />
          </button>
        </div>
        <div className="h-full overflow-y-auto pb-10">
          {children}
        </div>
      </div>
    </>
  )
}
