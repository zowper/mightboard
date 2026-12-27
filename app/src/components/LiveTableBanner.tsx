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
      className={`mb-2.5 rounded-xl border px-3 py-1.5 flex items-center justify-between gap-2 shadow-2xs ${
        isOffline
          ? 'bg-[#FFF1F2] border-[#FECDD3] text-[#9F1239]'
          : mode === 'host'
            ? 'bg-[#EFF6FF] border-[#BFDBFE] text-[#1E3A8A]'
            : 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]'
      }`}
    >
      <div className="flex items-center gap-1.5 min-w-0 text-xs font-bold">
        <span className="inline-flex items-center gap-1.5 truncate">
          {isOffline ? (
            <WifiOff className="w-3.5 h-3.5 text-[#BE123C] shrink-0" />
          ) : isReconnecting ? (
            <RefreshCw className="w-3.5 h-3.5 animate-spin text-[#B45309] shrink-0" />
          ) : (
            <Radio className="w-3.5 h-3.5 text-[#059669] shrink-0" />
          )}
          <span className="truncate">
            {mode === 'host'
              ? `Live Host · ${roomCode}`
              : `${hostMember?.name || 'Host'} · ${roomCode}`}
          </span>
        </span>

        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[11px] font-extrabold bg-white/90 text-[#1F2430] border border-[#E5DFD3] tabular-nums shrink-0">
          <Users className="w-3 h-3" />
          {members.length}
        </span>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        {mode === 'guest' && (
          <button
            type="button"
            onClick={requestSync}
            className={`inline-flex items-center gap-1 px-2.5 py-1 min-h-[32px] rounded-lg text-[11px] font-bold border transition ${
              isOffline
                ? 'bg-[#BE123C] text-white border-[#BE123C] hover:bg-[#9F1239]'
                : 'bg-white text-[#1F2430] border-[#D3C9B8] hover:bg-[#F5EFE6]'
            }`}
            title={isOffline ? 'Offline — tap to reconnect' : 'Resync with Host'}
          >
            <RefreshCw className="w-3 h-3 shrink-0" />
            <span>{isOffline ? 'Offline · Reconnect' : 'Sync'}</span>
          </button>
        )}
        {mode === 'host' && isOffline && (
          <button
            type="button"
            onClick={() => {
              requestSync();
              setRoomModalOpen(true);
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1 min-h-[32px] rounded-lg text-[11px] font-bold bg-[#BE123C] text-white border border-[#BE123C] hover:bg-[#9F1239] transition"
            title="Offline — tap to reconnect"
          >
            <RefreshCw className="w-3 h-3 shrink-0" />
            <span>Offline · Reconnect</span>
          </button>
        )}
        <button
          type="button"
          onClick={() => setRoomModalOpen(true)}
          className="inline-flex items-center gap-1 px-2.5 py-1 min-h-[32px] rounded-lg text-[11px] font-bold text-white bg-[#1F2430] hover:bg-[#11151D] transition"
        >
          <QrCode className="w-3 h-3 shrink-0" />
          <span>{mode === 'host' ? 'Invite QR' : 'Table'}</span>
        </button>
      </div>
    </div>
  );
}
