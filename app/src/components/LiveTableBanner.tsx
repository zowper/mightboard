import { QrCode, Radio, RefreshCw, Users, WifiOff } from 'lucide-react';
import { useRoom } from '../context/RoomContext';

export function LiveTableBanner() {
  const {
    mode,
    roomCode,
    connectionStatus,
    members,
    setRoomModalOpen,
    requestSync,
  } = useRoom();

  if (mode === 'solo' || !roomCode) return null;

  const hostMember = members.find((m) => m.isHost);
  const isOffline = connectionStatus === 'error' || connectionStatus === 'disconnected';
  const isReconnecting =
    connectionStatus === 'connecting' || connectionStatus === 'reconnecting';

  return (
    <div
      className={`mb-4 rounded-2xl border px-4 py-2.5 flex flex-wrap items-center justify-between gap-2.5 shadow-2xs ${
        mode === 'host'
          ? 'bg-[#EFF6FF] border-[#BFDBFE] text-[#1E3A8A]'
          : 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]'
      }`}
    >
      <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm font-bold">
        <span className="inline-flex items-center gap-1.5">
          {isOffline ? (
            <WifiOff className="w-4 h-4 text-[#BE123C]" />
          ) : isReconnecting ? (
            <RefreshCw className="w-4 h-4 animate-spin text-[#B45309]" />
          ) : (
            <Radio className="w-4 h-4 text-[#059669]" />
          )}
          {mode === 'host'
            ? `Hosting Live Table • ${roomCode}`
            : `Following ${hostMember?.name || 'Host'} • Live (${roomCode})`}
        </span>

        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-white/90 text-[#1F2430] border border-[#E5DFD3] tabular-nums">
          <Users className="w-3 h-3" />
          {members.length} {members.length === 1 ? 'phone' : 'phones'}
        </span>
      </div>

      <div className="flex items-center gap-2">
        {mode === 'guest' && (
          <button
            type="button"
            onClick={requestSync}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-white text-[#1F2430] border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
            title="Resync with Host"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Sync
          </button>
        )}
        <button
          type="button"
          onClick={() => setRoomModalOpen(true)}
          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold text-white bg-[#1F2430] hover:bg-[#11151D] transition"
        >
          <QrCode className="w-3.5 h-3.5" />
          {mode === 'host' ? 'Invite QR' : 'Table Info'}
        </button>
      </div>
    </div>
  );
}
