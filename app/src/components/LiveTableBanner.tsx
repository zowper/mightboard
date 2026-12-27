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
      className={`mb-3 rounded-2xl border-2 px-3 py-2 flex flex-wrap items-center justify-between gap-2 shadow-[0_3px_0_rgba(34,29,26,0.08)] ${
        isOffline
          ? 'bg-[#FFF1F2] border-[#FDA4AF] text-[#881337]'
          : mode === 'host'
            ? 'bg-[#FFFDF9] border-[#93C5FD] text-[#1E3A8A]'
            : 'bg-[#FFFDF9] border-[#6EE7B7] text-[#065F46]'
      }`}
    >
      <div className="flex items-center gap-2 min-w-0 text-xs font-bold">
        {/* Live Tabletop Status Medallion */}
        <span
          className={`inline-flex items-center justify-center w-7 h-7 rounded-xl border shrink-0 ${
            isOffline
              ? 'bg-[#FFE4E6] border-[#FDA4AF] text-[#BE123C]'
              : isReconnecting
                ? 'bg-[#FEF3C7] border-[#FCD34D] text-[#B45309]'
                : mode === 'host'
                  ? 'bg-[#DBEAFE] border-[#93C5FD] text-[#1D4ED8]'
                  : 'bg-[#D1FAE5] border-[#6EE7B7] text-[#047857]'
          }`}
        >
          {isOffline ? (
            <WifiOff className="w-3.5 h-3.5 shrink-0" />
          ) : isReconnecting ? (
            <RefreshCw className="w-3.5 h-3.5 animate-spin shrink-0" />
          ) : (
            <Radio className="w-3.5 h-3.5 shrink-0" />
          )}
        </span>

        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
          <span className="truncate font-extrabold text-[#221D1A]">
            {mode === 'host' ? 'Live Table Host' : `${hostMember?.name || 'Host'}'s Table`}
          </span>

          {/* Tactile Table Placard Code Stamp */}
          <span
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg font-playful font-bold text-xs tracking-widest uppercase border"
            style={
              isOffline
                ? {
                    backgroundColor: '#FFE4E6',
                    color: '#881337',
                    borderColor: '#FDA4AF',
                  }
                : {
                    backgroundColor: 'var(--game-badge-bg, #FEF3C7)',
                    color: 'var(--game-badge-text, #78350F)',
                    borderColor: 'var(--game-border, #E5D9C5)',
                  }
            }
          >
            {!isOffline && !isReconnecting && (
              <span className="relative flex h-2 w-2 shrink-0" aria-hidden="true">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#059669] opacity-65" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-[#059669]" />
              </span>
            )}
            <span>{roomCode}</span>
          </span>

          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-[#F5ECDC] text-[#221D1A] border border-[#E5D9C5] tabular-nums shrink-0">
            <Users className="w-3 h-3" />
            {members.length}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        {mode === 'guest' && (
          <button
            type="button"
            onClick={requestSync}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[32px] rounded-xl text-[11px] font-extrabold border transition ${
              isOffline
                ? 'bg-[#BE123C] text-white border-[#BE123C] hover:bg-[#9F1239]'
                : 'bg-[#FFFDF9] text-[#221D1A] border-[#CEBFA7] hover:bg-[#F5ECDC]'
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
            className="inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[32px] rounded-xl text-[11px] font-extrabold bg-[#BE123C] text-white border border-[#BE123C] hover:bg-[#9F1239] transition"
            title="Offline — tap to reconnect"
          >
            <RefreshCw className="w-3 h-3 shrink-0" />
            <span>Offline · Reconnect</span>
          </button>
        )}
        <button
          type="button"
          onClick={() => setRoomModalOpen(true)}
          className="inline-flex items-center gap-1 px-3 py-1.5 min-h-[32px] rounded-xl text-[11px] font-extrabold btn-tactile"
          style={{
            backgroundColor: 'var(--game-primary, #1F2430)',
            color: 'var(--game-primary-text, #FFFFFF)',
          }}
        >
          <QrCode className="w-3.5 h-3.5 shrink-0" />
          <span>{mode === 'host' ? 'Invite QR' : 'Table'}</span>
        </button>
      </div>
    </div>
  );
}
