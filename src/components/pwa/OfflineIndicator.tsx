import React from 'react';
import { WifiOff, RefreshCw } from 'lucide-react';
import { useOnlineStatus } from './usePWAInstall';

interface OfflineIndicatorProps {
  pendingSyncCount: number;
  offlineLabel: string;
}

export const OfflineIndicator: React.FC<OfflineIndicatorProps> = ({
  pendingSyncCount,
  offlineLabel,
}) => {
  const isOnline = useOnlineStatus();

  if (isOnline && pendingSyncCount === 0) return null;

  return (
    <div
      role="status"
      className={`fixed bottom-20 lg:bottom-4 left-4 z-40 flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-medium shadow-md border ${
        !isOnline
          ? 'bg-[#8B674A] text-white border-[#8B674A]'
          : 'bg-[#1F4D3A] text-white border-[#1F4D3A]'
      }`}
    >
      {!isOnline ? (
        <>
          <WifiOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{offlineLabel}</span>
        </>
      ) : (
        <>
          <RefreshCw className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />
          <span>Syncing {pendingSyncCount} offline update(s)...</span>
        </>
      )}
    </div>
  );
};
