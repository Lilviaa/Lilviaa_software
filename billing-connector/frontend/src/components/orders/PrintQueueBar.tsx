interface PrintQueueBarProps {
  selectedCount: number;
  onPrint: () => void;
  is4Up: boolean;
  onToggle4Up: (val: boolean) => void;
}

export function PrintQueueBar({ selectedCount, onPrint, is4Up, onToggle4Up }: PrintQueueBarProps) {
  if (selectedCount === 0) return null;

  return (
    <div className="no-print" style={{
      position: 'fixed',
      bottom: 32,
      left: '50%',
      transform: 'translateX(-50%)',
      backgroundColor: 'var(--color-cocoa)',
      color: 'white',
      padding: '16px 24px',
      borderRadius: 'var(--radius-lg)',
      display: 'flex',
      alignItems: 'center',
      gap: 24,
      boxShadow: '0 8px 32px rgba(0,0,0,0.2)',
      zIndex: 500
    }}>
      <div style={{ fontWeight: 600 }}>
        {selectedCount} Invoice{selectedCount > 1 ? 's' : ''} Selected
      </div>
      
      <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14 }}>
        <input 
          type="checkbox" 
          checked={is4Up} 
          onChange={e => onToggle4Up(e.target.checked)} 
        />
        4-per-sheet (A4)
      </label>

      <button className="accent" onClick={onPrint} style={{ boxShadow: '0 2px 8px rgba(0,0,0,0.3)' }}>
        Print Selected
      </button>
    </div>
  );
}
