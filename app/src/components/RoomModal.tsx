import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  Copy,
  Crown,
  LogOut,
  Radio,
  RefreshCw,
  SlidersHorizontal,
  Smartphone,
  Users,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import type { MarkerColorId } from '../types/game';
import { useRoom } from '../context/RoomContext';
import { useModalBehavior } from '../hooks/useModalBehavior';
import { MARKER_COLORS, getMarkerColor } from '../utils/colors';
import { normalizeRoomCode } from '../sync/transport';

export function RoomModal() {
  const {
    mode,
    roomCode,
    connectionStatus,
    brokerName,
    brokerIndex,
    connectionError,
    me,
    members,
    roomModalOpen,
    setRoomModalOpen,
    pendingJoinCode,
    setPendingJoinCode,
    pendingBrokerIndex,
    setPendingBrokerIndex,
    preferredName,
    preferredColorId,
    startHosting,
    joinRoom,
    updateMyProfile,
    endOrLeaveRoom,
    requestSync,
  } = useRoom();

  const dialogRef = useRef<HTMLDivElement | null>(null);
  const [activeTab, setActiveTab] = useState<'host' | 'join'>('host');
  const [nameInput, setNameInput] = useState<string>(preferredName);
  const [colorInput, setColorInput] = useState<MarkerColorId>(preferredColorId);
  const [codeInput, setCodeInput] = useState<string>(pendingJoinCode);
  const [qrSvg, setQrSvg] = useState<string>('');
  const [copiedLink, setCopiedLink] = useState<boolean>(false);
  const [profileSaved, setProfileSaved] = useState<boolean>(false);
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);

  useModalBehavior({
    open: roomModalOpen,
    onClose: () => setRoomModalOpen(false),
    containerRef: dialogRef,
  });

  // Sync defaults when modal opens or pendingJoinCode arrives from ?room=CODE
  useEffect(() => {
    if (!roomModalOpen) {
      setSettingsOpen(false);
      return;
    }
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
      return `https://zowper.github.io/mightboard/?room=${roomCode}&b=${brokerIndex}`;
    }
    const base = `${window.location.origin}${window.location.pathname}`;
    return `${base}?room=${roomCode}&b=${brokerIndex}`;
  }, [roomCode, brokerIndex]);

  // Dynamically load qrcode & generate crisp vector SVG QR code whenever roomCode/broker changes
  useEffect(() => {
    if (!joinUrl) {
      setQrSvg('');
      return;
    }
    let cancelled = false;
    import('qrcode')
      .then((mod) => {
        const qr = (mod as typeof import('qrcode') & { default?: typeof import('qrcode') }).default ?? mod;
        return qr.toString(joinUrl, {
          type: 'svg',
          margin: 2,
          errorCorrectionLevel: 'M',
          color: {
            dark: '#221D1A',
            light: '#FFFFFF',
          },
        });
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

  const handleStep1Submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (activeTab === 'host') {
      setPendingJoinCode('');
      startHosting(nameInput, colorInput);
    } else {
      const clean = normalizeRoomCode(codeInput);
      const brokerIdx = pendingBrokerIndex ?? undefined;
      setCodeInput(clean);
      joinRoom(clean, nameInput, colorInput, brokerIdx);
      setPendingJoinCode('');
    }
  };

  const statusPill = () => {
    if (connectionStatus === 'connected') {
      return (
        <span
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-extrabold bg-[#ECFDF5] text-[#065F46] border-2 border-[#6EE7B7]"
          title={brokerName ? `Connected via ${brokerName}` : 'Connected'}
        >
          <Wifi className="w-3.5 h-3.5" />
          Live
        </span>
      );
    }
    if (connectionStatus === 'connecting' || connectionStatus === 'reconnecting') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-extrabold bg-[#FFFBEB] text-[#92400E] border-2 border-[#FCD34D]">
          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
          {connectionStatus === 'connecting' ? 'Connecting…' : 'Reconnecting…'}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-extrabold bg-[#FFF1F2] text-[#9F1239] border-2 border-[#FDA4AF]">
        <WifiOff className="w-3.5 h-3.5" />
        Offline
      </span>
    );
  };

  const isConnectedStep = (mode === 'host' || mode === 'guest') && Boolean(roomCode);

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-[#221D1A]/50 backdrop-blur-[3px]">
      <div
        className="fixed inset-0"
        onClick={() => setRoomModalOpen(false)}
        aria-hidden="true"
      />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="Live Multi-Phone Table"
        className="relative z-10 w-full sm:max-w-md bg-[#FBF6EC] paper-canvas rounded-t-3xl sm:rounded-3xl shadow-2xl border-2 border-[#DFD2BC] overflow-hidden max-h-[92vh] flex flex-col animate-pop-in pb-[env(safe-area-inset-bottom)]"
      >
        {/* Top Accent Strip */}
        <div
          className="h-2 w-full shrink-0"
          style={{
            background:
              'linear-gradient(90deg, #1D4ED8 0%, #059669 50%, #7C3AED 100%)',
          }}
          aria-hidden="true"
        />

        {/* Header */}
        <div className="px-4 sm:px-5 py-3.5 bg-[#FFFDF9] border-b-2 border-[#E5D9C5] flex items-center justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-[#EFF6FF] border-2 border-[#93C5FD] text-[#1D4ED8] flex items-center justify-center shrink-0 -rotate-2 shadow-2xs">
              <Radio className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#221D1A] leading-tight truncate">
                Live Table
              </h2>
              <p className="font-hand text-sm font-bold text-[#5C5249] truncate">
                {isConnectedStep
                  ? mode === 'host'
                    ? 'Hosting multi-phone game night'
                    : 'Connected to the host table'
                  : 'Sync phones & deal private cards'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {isConnectedStep && statusPill()}
            <button
              type="button"
              onClick={() => setRoomModalOpen(false)}
              className="p-2 rounded-xl text-[#5C5249] hover:text-[#221D1A] hover:bg-[#F5ECDC] transition"
              aria-label="Close Live Table modal"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-4">
          {connectionError && (
            <div className="rounded-2xl bg-[#FFF1F2] border-2 border-[#FDA4AF] px-3.5 py-2.5 text-xs font-extrabold text-[#9F1239]">
              {connectionError}
            </div>
          )}

          {/* STEP 1: DISCONNECTED (Host Table vs Join Table) */}
          {!isConnectedStep && (
            <form onSubmit={handleStep1Submit} className="space-y-4 cardstock-card rounded-2xl p-4 sm:p-5">
              {/* Segmented Toggle */}
              <div className="grid grid-cols-2 gap-1.5 bg-[#FBF6EC] p-1.5 rounded-2xl border-2 border-[#E5D9C5]">
                <button
                  type="button"
                  onClick={() => setActiveTab('host')}
                  className={`py-2 px-3 rounded-xl text-xs sm:text-sm font-extrabold transition ${
                    activeTab === 'host'
                      ? 'bg-[#1D4ED8] text-white shadow-[0_2px_0_#1E3A8A]'
                      : 'text-[#5C5249] hover:text-[#221D1A] hover:bg-[#F5ECDC]'
                  }`}
                >
                  Host Table
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('join')}
                  className={`py-2 px-3 rounded-xl text-xs sm:text-sm font-extrabold transition ${
                    activeTab === 'join'
                      ? 'bg-[#047857] text-white shadow-[0_2px_0_#065F46]'
                      : 'text-[#5C5249] hover:text-[#221D1A] hover:bg-[#F5ECDC]'
                  }`}
                >
                  Join Table
                </button>
              </div>

              {/* Room Code Input (Join Tab Only — Warm Ivory Surface, Never Black) */}
              {activeTab === 'join' && (
                <div>
                  <label
                    htmlFor="room-code-input"
                    className="block text-xs font-extrabold uppercase tracking-wider text-[#5C5249] mb-1.5"
                  >
                    4-Letter Room Code
                  </label>
                  <input
                    id="room-code-input"
                    type="text"
                    required
                    maxLength={4}
                    value={codeInput}
                    onChange={(e) => {
                      setPendingBrokerIndex(null);
                      setCodeInput(normalizeRoomCode(e.target.value));
                    }}
                    placeholder="MINT"
                    autoComplete="off"
                    className="w-full px-4 py-2.5 rounded-2xl bg-[#FFFDF9] text-[#221D1A] border-2 border-[#CEBFA7] font-mono text-2xl font-extrabold tracking-[0.28em] uppercase text-center focus:outline-none focus:ring-2 focus:ring-[#047857] focus:border-[#047857]"
                  />
                </div>
              )}

              {/* Your Name */}
              <div>
                <label
                  htmlFor="room-name-input"
                  className="block text-xs font-extrabold uppercase tracking-wider text-[#5C5249] mb-1.5"
                >
                  Your Name
                </label>
                <input
                  id="room-name-input"
                  type="text"
                  required
                  maxLength={24}
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  placeholder={activeTab === 'host' ? 'e.g. Melinda' : 'e.g. Jordan'}
                  className="w-full px-3.5 py-2.5 rounded-2xl bg-[#FFFDF9] text-[#221D1A] border-2 border-[#CEBFA7] text-sm font-bold placeholder:text-[#786C61] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8] focus:border-[#1D4ED8]"
                />
              </div>

              {/* Compact Marker Color-Dot Row */}
              <div>
                <span className="block text-xs font-extrabold uppercase tracking-wider text-[#5C5249] mb-2">
                  Dry-Erase Marker Color
                </span>
                <div className="grid grid-cols-6 gap-2">
                  {MARKER_COLORS.map((swatch) => {
                    const selected = swatch.id === colorInput;
                    return (
                      <button
                        key={swatch.id}
                        type="button"
                        onClick={() => setColorInput(swatch.id)}
                        className={`h-8 rounded-full border-2 transition flex items-center justify-center text-white ${
                          selected
                            ? 'border-[#221D1A] ring-2 ring-[#221D1A]/20 scale-105'
                            : 'border-white hover:scale-105 shadow-2xs'
                        }`}
                        style={{ backgroundColor: swatch.buttonBg }}
                        title={swatch.name}
                        aria-label={swatch.name}
                      >
                        {selected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Single Primary CTA */}
              {activeTab === 'host' ? (
                <button
                  type="submit"
                  className="btn-tactile w-full py-3 rounded-2xl font-extrabold text-sm text-white bg-[#1D4ED8] hover:bg-[#1E40AF] border-2 border-[#1E3A8A] transition inline-flex items-center justify-center gap-2"
                >
                  <Radio className="w-4 h-4" />
                  Start Live Table
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={normalizeRoomCode(codeInput).length !== 4}
                  className="btn-tactile w-full py-3 rounded-2xl font-extrabold text-sm text-white bg-[#047857] hover:bg-[#065F46] border-2 border-[#065F46] disabled:opacity-50 disabled:cursor-not-allowed transition inline-flex items-center justify-center gap-2"
                >
                  <Smartphone className="w-4 h-4" />
                  Join Table
                </button>
              )}
            </form>
          )}

          {/* STEP 2: CONNECTED (Host or Guest) */}
          {isConnectedStep && roomCode && (
            <div className="space-y-4">
              {/* Hero QR Code + Giant 4-Letter Code + Copy Join Link */}
              <div className="whiteboard-frame rounded-3xl p-4 sm:p-5 flex flex-col items-center text-center">
                <div
                  className="w-40 h-40 rounded-2xl bg-white border-2 border-[#221D1A] p-2 shadow-xs flex items-center justify-center [&>svg]:w-full [&>svg]:h-full"
                  dangerouslySetInnerHTML={{ __html: qrSvg }}
                />

                <div className="mt-3">
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#5C5249]">
                    Table Code
                  </span>
                  <div className="mt-1 px-4 py-1 rounded-2xl bg-[#EFF6FF] border-2 border-dashed border-[#93C5FD] font-mono text-3xl sm:text-4xl font-extrabold tracking-[0.22em] text-[#1E3A8A] leading-tight">
                    {roomCode}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleCopyJoinLink}
                  className="btn-tactile mt-3.5 w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-extrabold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] border-2 border-[#1E3A8A] transition"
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

              {/* Compact Connected Players Pill List */}
              <div className="cardstock-card rounded-2xl p-4">
                <div className="flex items-center justify-between gap-2 mb-2.5">
                  <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#5C5249]">
                    <Users className="w-3.5 h-3.5 text-[#1D4ED8]" />
                    Around the Table ({members.length}/12)
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {members.map((m) => {
                    const c = getMarkerColor(m.colorId);
                    const isMe = m.id === me?.id;
                    return (
                      <span
                        key={m.id}
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold border-2 max-w-full"
                        style={{
                          backgroundColor: c.softBg,
                          color: c.softText,
                          borderColor: c.borderHex,
                        }}
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: c.hex }}
                        />
                        <span className="truncate">{m.name}</span>
                        {m.isHost && (
                          <Crown
                            className="w-3.5 h-3.5 shrink-0 fill-[#FCD34D] text-[#B45309]"
                            aria-label="Host"
                          />
                        )}
                        {isMe && (
                          <span className="text-[10px] font-extrabold opacity-80 shrink-0">
                            (You)
                          </span>
                        )}
                      </span>
                    );
                  })}
                </div>
              </div>

              {/* Collapsed My Profile & Connection Disclosure */}
              <div className="rounded-2xl border-2 border-[#E5D9C5] bg-[#FFFDF9] overflow-hidden">
                <button
                  type="button"
                  onClick={() => setSettingsOpen((prev) => !prev)}
                  className="w-full px-3.5 py-3 flex items-center justify-between gap-2 text-xs font-extrabold text-[#221D1A] hover:bg-[#FBF6EC] transition"
                  aria-expanded={settingsOpen}
                >
                  <span className="inline-flex items-center gap-2">
                    <SlidersHorizontal className="w-3.5 h-3.5 text-[#5C5249]" />
                    My Profile &amp; Connection
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 text-[#5C5249] transition-transform ${
                      settingsOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {settingsOpen && (
                  <div className="px-3.5 pb-3.5 pt-2.5 border-t border-[#EDE2CF] space-y-3">
                    {/* Name Update */}
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={nameInput}
                        maxLength={24}
                        onChange={(e) => setNameInput(e.target.value)}
                        aria-label="Update display name"
                        className="flex-1 min-w-0 px-3 py-1.5 rounded-xl bg-[#FFFDF9] text-[#221D1A] border-2 border-[#CEBFA7] text-sm font-bold focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          updateMyProfile(nameInput, colorInput);
                          setProfileSaved(true);
                          window.setTimeout(() => setProfileSaved(false), 1800);
                        }}
                        className="px-3.5 py-1.5 rounded-xl text-xs font-extrabold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] transition shrink-0"
                      >
                        {profileSaved ? 'Saved!' : 'Save'}
                      </button>
                    </div>

                    {/* Marker Color Dots */}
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
                            className={`h-7 rounded-full border-2 transition flex items-center justify-center text-white ${
                              selected
                                ? 'border-[#221D1A] scale-105'
                                : 'border-white hover:scale-105'
                            }`}
                            style={{ backgroundColor: swatch.buttonBg }}
                            title={swatch.name}
                            aria-label={`Select ${swatch.name}`}
                          >
                            {selected && <Check className="w-3 h-3 stroke-[3]" />}
                          </button>
                        );
                      })}
                    </div>

                    {/* Connection Info + Sync + Leave/End Actions */}
                    <div className="pt-2 border-t border-[#EDE2CF] flex flex-wrap items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={requestSync}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold bg-[#FBF6EC] border-2 border-[#CEBFA7] text-[#221D1A] hover:bg-[#F5ECDC] transition"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        Sync{brokerName ? ` (${brokerName})` : ''}
                      </button>

                      <button
                        type="button"
                        onClick={endOrLeaveRoom}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold text-white bg-[#BE123C] hover:bg-[#9F1239] transition"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        {mode === 'host' ? 'End Table' : 'Leave Table'}
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Primary Return Action */}
              <button
                type="button"
                onClick={() => setRoomModalOpen(false)}
                className="btn-tactile w-full py-3 rounded-2xl text-sm font-extrabold text-white bg-[#047857] hover:bg-[#065F46] border-2 border-[#065F46] transition"
              >
                {mode === 'host' ? 'Start Playing' : 'Return to Game'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
