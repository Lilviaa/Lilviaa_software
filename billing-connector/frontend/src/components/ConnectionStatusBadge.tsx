import { useEffect, useState } from 'react';
import { getConnectionStatus } from '../lib/tauri-api';
import { ConnectionStatus } from '../types/bill';

export function ConnectionStatusBadge() {
  const [status, setStatus] = useState<ConnectionStatus>({ connected: false, mode: 'offline', last_sync: null });

  useEffect(() => {
    let mounted = true;

    async function pollStatus() {
      try {
        const s = await getConnectionStatus();
        if (mounted) setStatus(s);
      } catch (err) {
        console.error("Failed to get connection status", err);
      }
    }

    // Poll immediately, then every 3 seconds
    pollStatus();
    const interval = setInterval(pollStatus, 3000);

    return () => {
      mounted = false;
      clearInterval(interval);
    };
  }, []);

  let badgeClass = 'offline';
  let text = 'Offline';

  if (status.connected) {
    if (status.mode === 'websocket') {
      badgeClass = 'connected websocket';
      text = 'Connected (WS)';
    } else if (status.mode === 'polling') {
      badgeClass = 'connected polling';
      text = 'Connected (Polling)';
    }
  } else if (status.mode !== 'offline') {
    badgeClass = 'reconnecting';
    text = 'Reconnecting...';
  }

  return (
    <div className={`badge ${badgeClass}`}>
      {text}
      {status.last_sync && <span style={{ fontWeight: 'normal', marginLeft: 8, fontSize: 11 }}>Last Sync: {new Date(status.last_sync).toLocaleTimeString()}</span>}
    </div>
  );
}
