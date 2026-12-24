import { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import {
  Check,
  Copy,
  Crown,
  LogOut,
  Radio,
  RefreshCw,
  Smartphone,
  Users,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import type { MarkerColorId } from '../types/game';
import { useRoom } from '../context/RoomContext';
import { MARKER_COLORS, getMarkerColor } from '../utils/colors';
import { normalizeRoomCode } from '../sync/transport';

export function RoomModal() {
  const {
    mode,
    roomCode,
    connectionStatus,
    brokerName,
    connectionError,
    me,
    members,
    roomModalOpen,
    setRoomModalOpen,
    pendingJoinCode,
    setPendingJoinCode,
    preferredName,
    preferredColorId,
    startHosting,
    joinRoom,
    updateMyProfile,
    endOrLeaveRoom,
    requestSync,
  } = useRoom();

  const [activeTab, setActiveTab] = useState<'host' | 'join'>('host');
  const [nameInput, setNameInput] = useState<string>(preferredName);
  const [colorInput, setColorInput] = useState<MarkerColorId>(preferredColorId);
  const [codeInput, setCodeInput] = useState<string>(pendingJoinCode);
  const [qrSvg, setQrSvg] = useState<string>('');
  const [copiedLink, setCopiedLink] = useState<boolean>(false);
  const [profileSaved, setProfileSaved] = useState<boolean>(false);

  // Close on Escape key
  useEffect(() => {
    if (!roomModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setRoomModalOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [roomModalOpen, setRoomModalOpen]);

  // Sync defaults when modal opens or pendingJoinCode arrives from ?room=CODE
  useEffect(() => {
    if (!roomModalOpen) return;
    setNameInput(me?.name || preferredName);
    setColorInput(me?.colorId || preferredColorId);
    if (pendingJoinCode) {
      setCodeInput(normalizeRoomCode(pendingJoinCode));
      setActiveTab('join');
    } else if (mode === 'guest') {
      setActiveTab('join');
    } else {
      setActiveTab('host');
    }
  }, [roomModalOpen, pendingJoinCode, mode, me, preferredName, preferredColorId]);

  const joinUrl = useMemo(() => {
    if (!roomCode) return '';
    if (typeof window === 'undefined') {
      return `https://zowper.github.io/mightboard/?room=${roomCode}`;
    }
    const base = `${window.location.origin}${window.location.pathname}`;
    return `${base}?room=${roomCode}`;
  }, [roomCode]);

  // Generate crisp vector SVG QR code whenever roomCode changes
  useEffect(() => {
    if (!joinUrl) {
      setQrSvg('');
      return;
    }
    let cancelled = false;
    QRCode.toString(joinUrl, {
      type: 'svg',
      margin: 2,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#1F2430',
        light: '#FFFFFF',
      },
    })
      .then((svg) => {
        if (!cancelled) setQrSvg(svg);
      })
      .catch(() => {
        if (!cancelled) setQrSvg('');
      });
    return () => {
      cancelled = true;
    };
  }, [joinUrl]);

  if (!roomModalOpen) return null;

  const handleCopyJoinLink = () => {
    if (!joinUrl) return;
    const finish = () => {
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    };
    if (navigator.clipboard?.writeText) {
      navigator.clipboard
        .writeText(joinUrl)
        .then(finish)
        .catch(() => {
          try {
            const ta = document.createElement('textarea');
            ta.value = joinUrl;
            ta.style.position = 'fixed';
            ta.style.opacity = '0';
            document.body.appendChild(ta);
            ta.select();
            document.execCommand('copy');
            document.body.removeChild(ta);
          } catch {
            // ignore
          }
          finish();
        });
    } else {
      finish();
    }
  };

  const handleStartHosting = (e: React.FormEvent) => {
    e.preventDefault();
    startHosting(nameInput, colorInput);
  };

  const handleJoinRoom = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = normalizeRoomCode(codeInput);
    setCodeInput(clean);
    setPendingJoinCode('');
    joinRoom(clean, nameInput, colorInput);
  };

  const statusPill = () => {
    if (connectionStatus === 'connected') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
          <Wifi className="w-3.5 h-3.5" />
          Live{brokerName ? ` • ${brokerName}` : ''}
        </span>
      );
    }
    if (connectionStatus === 'connecting' || connectionStatus === 'reconnecting') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A]">
          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
          {connectionStatus === 'connecting' ? 'Connecting...' : 'Reconnecting...'}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-[#FFF1F2] text-[#9F1239] border border-[#FECDD3]">
        <WifiOff className="w-3.5 h-3.5" />
        Offline
      </span>
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1F2430]/45 backdrop-blur-[2px]">
      <div
        className="fixed inset-0"
        onClick={() => setRoomModalOpen(false)}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Live Multi-Phone Table Sync"
        className="relative z-10 w-full max-w-xl bg-[#FAF7F2] rounded-3xl shadow-2xl border border-[#E5DFD3] overflow-hidden max-h-[92vh] flex flex-col"
      >
        {/* Top Accent Strip */}
        <div
          className="h-1.5 w-full shrink-0"
          style={{
            background:
              'linear-gradient(90deg, #2563EB 0%, #059669 50%, #7C3AED 100%)',
          }}
        />

        {/* Header */}
        <div className="px-6 py-4 bg-white border-b border-[#E5DFD3] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] text-[#1D4ED8] flex items-center justify-center shrink-0">
              <Radio className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-xl font-bold text-[#1F2430] leading-tight">
                Live Multi-Phone Table
              </h2>
              <p className="text-xs text-[#525B6E]">
                Sync up to 12 phones — shared boards + private secret cards!
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setRoomModalOpen(false)}
            className="p-2 rounded-lg text-[#525B6E] hover:text-[#1F2430] hover:bg-[#F5EFE6] transition"
            aria-label="Close Live Table modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-5">
          {connectionError && (
            <div className="rounded-xl bg-[#FFF1F2] border border-[#FECDD3] px-4 py-3 text-xs font-bold text-[#9F1239]">
              {connectionError}
            </div>
          )}

          {/* SOLO MODE: Host vs Join Tabs */}
          {mode === 'solo' && (
            <>
              <div className="grid grid-cols-2 gap-1.5 bg-white p-1 rounded-2xl border border-[#E5DFD3]">
                <button
                  type="button"
                  onClick={() => setActiveTab('host')}
                  className={`py-2.5 px-3 rounded-xl text-xs sm:text-sm font-bold transition ${
                    activeTab === 'host'
                      ? 'bg-[#1F2430] text-white shadow-xs'
                      : 'text-[#525B6E] hover:text-[#1F2430] hover:bg-[#F5EFE6]'
                  }`}
                >
                  Host a Live Table
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('join')}
                  className={`py-2.5 px-3 rounded-xl text-xs sm:text-sm font-bold transition ${
                    activeTab === 'join'
                      ? 'bg-[#1F2430] text-white shadow-xs'
                      : 'text-[#525B6E] hover:text-[#1F2430] hover:bg-[#F5EFE6]'
                  }`}
                >
                  Join with Code
                </button>
              </div>

              {activeTab === 'host' ? (
                <form onSubmit={handleStartHosting} className="space-y-4">
                  <div className="rounded-2xl bg-[#EFF6FF] border border-[#BFDBFE] p-4 text-xs sm:text-sm text-[#1E3A8A] leading-relaxed">
                    <strong className="text-[#1F2430]">How it works:</strong> Start a Live Table to get a{' '}
                    <strong>4-letter Room Code &amp; QR Code</strong>. Everyone scans it on their own phone to see shared boards, live scores, synced timers, and receive their own private secret roles/words!
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#1F2430] mb-1">
                      Your Name (Host)
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={24}
                      value={nameInput}
                      onChange={(e) => setNameInput(e.target.value)}
                      placeholder="e.g. Melinda"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white text-[#1F2430] border border-[#D3C9B8] text-sm font-bold focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#1F2430] mb-2">
                      Your Dry-Erase Marker Color
                    </label>
                    <div className="grid grid-cols-6 gap-2">
                      {MARKER_COLORS.map((swatch) => {
                        const selected = swatch.id === colorInput;
                        return (
                          <button
                            key={swatch.id}
                            type="button"
                            onClick={() => setColorInput(swatch.id)}
                            className={`h-9 rounded-xl border-2 transition flex items-center justify-center text-xs font-extrabold text-white ${
                              selected
                                ? 'border-[#1F2430] scale-105 shadow-sm'
                                : 'border-white hover:scale-105'
                            }`}
                            style={{ backgroundColor: swatch.buttonBg }}
                            title={swatch.name}
                            aria-label={swatch.name}
                          >
                            {selected ? '✓' : ''}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="w-full py-3 rounded-xl font-bold text-sm text-white bg-[#1D4ED8] hover:bg-[#1E40AF] shadow-sm transition inline-flex items-center justify-center gap-2"
                  >
                    <Radio className="w-4 h-4" />
                    Start Live Table
                  </button>
                </form>
              ) : (
                <form onSubmit={handleJoinRoom} className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-[#1F2430] mb-1">
                      4-Letter Room Code
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={4}
                      value={codeInput}
                      onChange={(e) => setCodeInput(normalizeRoomCode(e.target.value))}
                      placeholder="e.g. MINT"
                      aria-label="Room Code"
                      className="w-full px-4 py-3 rounded-xl bg-white text-[#1F2430] border-2 border-[#D3C9B8] font-display text-2xl font-extrabold tracking-[0.25em] uppercase text-center focus:outline-none focus:ring-2 focus:ring-[#2563EB] focus:border-[#2563EB]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#1F2430] mb-1">
                      Your Name
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={24}
                      value={nameInput}
                      onChange={(e) => setNameInput(e.target.value)}
                      placeholder="e.g. Jordan"
                      aria-label="Your Name"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white text-[#1F2430] border border-[#D3C9B8] text-sm font-bold focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#1F2430] mb-2">
                      Pick Your Dry-Erase Marker Color
                    </label>
                    <div className="grid grid-cols-6 gap-2">
                      {MARKER_COLORS.map((swatch) => {
                        const selected = swatch.id === colorInput;
                        return (
                          <button
                            key={swatch.id}
                            type="button"
                            onClick={() => setColorInput(swatch.id)}
                            className={`h-9 rounded-xl border-2 transition flex items-center justify-center text-xs font-extrabold text-white ${
                              selected
                                ? 'border-[#1F2430] scale-105 shadow-sm'
                                : 'border-white hover:scale-105'
                            }`}
                            style={{ backgroundColor: swatch.buttonBg }}
                            title={swatch.name}
                            aria-label={swatch.name}
                          >
                            {selected ? '✓' : ''}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={normalizeRoomCode(codeInput).length !== 4}
                    className="w-full py-3 rounded-xl font-bold text-sm text-white bg-[#047857] hover:bg-[#065F46] disabled:opacity-50 shadow-sm transition inline-flex items-center justify-center gap-2"
                  >
                    <Smartphone className="w-4 h-4" />
                    Join Live Table
                  </button>
                </form>
              )}
            </>
          )}

          {/* ACTIVE HOST VIEW */}
          {mode === 'host' && roomCode && (
            <div className="space-y-5">
              <div className="cardstock-card rounded-2xl p-5">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-[#525B6E]">
                    Hosting Live Table
                  </span>
                  {statusPill()}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 items-center">
                  {/* QR Code */}
                  <div className="sm:col-span-5 flex flex-col items-center">
                    <div
                      className="w-44 h-44 rounded-2xl bg-white border-2 border-[#1F2430] p-2 shadow-sm flex items-center justify-center [&>svg]:w-full [&>svg]:h-full"
                      dangerouslySetInnerHTML={{ __html: qrSvg }}
                    />
                    <span className="text-[11px] font-semibold text-[#525B6E] mt-2">
                      Scan with any phone camera
                    </span>
                  </div>

                  {/* Huge Room Code + Copy Link */}
                  <div className="sm:col-span-7 text-center sm:text-left space-y-3">
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[#525B6E]">
                        Room Code
                      </span>
                      <div className="font-display text-5xl font-extrabold tracking-[0.2em] text-[#1F2430] mt-0.5">
                        {roomCode}
                      </div>
                    </div>

                    <div className="px-3 py-2 rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] text-[11px] font-mono font-bold text-[#1E40AF] break-all">
                      {joinUrl}
                    </div>

                    <button
                      type="button"
                      onClick={handleCopyJoinLink}
                      className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] transition"
                    >
                      {copiedLink ? (
                        <>
                          <Check className="w-4 h-4" />
                          Join Link Copied!
                        </>
                      ) : (
                        <>
                          <Copy className="w-4 h-4" />
                          Copy Join Link
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>

              {/* Connected Players List */}
              <div className="cardstock-card rounded-2xl p-4">
                <div className="flex items-center justify-between mb-3">
                  <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#525B6E]">
                    <Users className="w-3.5 h-3.5 text-[#2563EB]" />
                    Connected Players ({members.length}/12)
                  </span>
                  <span className="text-[11px] font-medium text-[#525B6E]">
                    Auto-synced to Scorekeeper
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {members.map((m) => {
                    const c = getMarkerColor(m.colorId);
                    return (
                      <div
                        key={m.id}
                        className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border"
                        style={{
                          backgroundColor: c.softBg,
                          borderColor: c.borderHex,
                        }}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-3 h-3 rounded-full shrink-0"
                            style={{ backgroundColor: c.hex }}
                          />
                          <span
                            className="text-sm font-bold truncate"
                            style={{ color: c.softText }}
                          >
                            {m.name}
                          </span>
                        </div>
                        {m.isHost ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-white text-[#92400E] border border-[#FDE68A] shrink-0">
                            <Crown className="w-3 h-3 fill-[#F59E0B]" />
                            Host
                          </span>
                        ) : (
                          <span className="w-2 h-2 rounded-full bg-[#059669] shrink-0" title="Connected" />
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E5DFD3]">
                <button
                  type="button"
                  onClick={endOrLeaveRoom}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#BE123C] hover:bg-[#9F1239] transition"
                >
                  <LogOut className="w-4 h-4" />
                  End Live Table
                </button>
                <button
                  type="button"
                  onClick={() => setRoomModalOpen(false)}
                  className="px-5 py-2 rounded-xl text-sm font-bold text-white bg-[#1F2430] hover:bg-[#11151D] transition"
                >
                  Start Playing
                </button>
              </div>
            </div>
          )}

          {/* ACTIVE GUEST VIEW */}
          {mode === 'guest' && roomCode && (
            <div className="space-y-5">
              <div className="cardstock-card rounded-2xl p-5">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#525B6E]">
                      Joined Live Table
                    </span>
                    <div className="font-display text-3xl font-extrabold tracking-[0.18em] text-[#1F2430]">
                      {roomCode}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {statusPill()}
                    <button
                      type="button"
                      onClick={requestSync}
                      className="p-2 rounded-lg bg-white border border-[#D3C9B8] text-[#1F2430] hover:bg-[#F5EFE6]"
                      title="Force resync with Host"
                      aria-label="Force resync"
                    >
                      <RefreshCw className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                <p className="text-xs text-[#525B6E]">
                  Your screen automatically follows the Host&apos;s active game and receives your private cards directly. Timer sound is muted on Guest phones by default (tap the speaker icon anytime to unmute).
                </p>
              </div>

              {/* Quick Profile Edit */}
              <div className="cardstock-card rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-[#525B6E]">
                    Your Seat Profile
                  </span>
                  {profileSaved && (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-[#047857]">
                      <Check className="w-3.5 h-3.5" />
                      Updated!
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={nameInput}
                    maxLength={24}
                    onChange={(e) => setNameInput(e.target.value)}
                    aria-label="Update display name"
                    className="flex-1 px-3 py-2 rounded-xl bg-white text-[#1F2430] border border-[#D3C9B8] text-sm font-bold focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      updateMyProfile(nameInput, colorInput);
                      setProfileSaved(true);
                      window.setTimeout(() => setProfileSaved(false), 1800);
                    }}
                    className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#1F2430] hover:bg-[#11151D] transition"
                  >
                    Update
                  </button>
                </div>
                <div className="grid grid-cols-6 gap-1.5">
                  {MARKER_COLORS.map((swatch) => {
                    const selected = swatch.id === colorInput;
                    return (
                      <button
                        key={swatch.id}
                        type="button"
                        onClick={() => {
                          setColorInput(swatch.id);
                          updateMyProfile(nameInput, swatch.id);
                          setProfileSaved(true);
                          window.setTimeout(() => setProfileSaved(false), 1800);
                        }}
                        className={`h-7 rounded-lg border-2 transition flex items-center justify-center text-[11px] font-extrabold text-white ${
                          selected
                            ? 'border-[#1F2430] scale-105 shadow-xs'
                            : 'border-white hover:scale-105'
                        }`}
                        style={{ backgroundColor: swatch.buttonBg }}
                        title={swatch.name}
                        aria-label={`Select ${swatch.name}`}
                      >
                        {selected ? '✓' : ''}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Connected Players */}
              <div className="cardstock-card rounded-2xl p-4">
                <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#525B6E] mb-3">
                  <Users className="w-3.5 h-3.5 text-[#059669]" />
                  Players at Table ({members.length})
                </span>
                <div className="flex flex-wrap gap-2">
                  {members.map((m) => {
                    const c = getMarkerColor(m.colorId);
                    return (
                      <span
                        key={m.id}
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border"
                        style={{
                          backgroundColor: c.softBg,
                          color: c.softText,
                          borderColor: c.borderHex,
                        }}
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-full"
                          style={{ backgroundColor: c.hex }}
                        />
                        {m.name}
                        {m.isHost && ' (Host)'}
                        {m.id === me?.id && ' • You'}
                      </span>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#E5DFD3]">
                <button
                  type="button"
                  onClick={endOrLeaveRoom}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-[#9F1239] bg-white border border-[#FECDD3] hover:bg-[#FFF1F2] transition"
                >
                  <LogOut className="w-4 h-4" />
                  Leave Table
                </button>
                <button
                  type="button"
                  onClick={() => setRoomModalOpen(false)}
                  className="px-5 py-2 rounded-xl text-sm font-bold text-white bg-[#047857] hover:bg-[#065F46] transition"
                >
                  Return to Game
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
