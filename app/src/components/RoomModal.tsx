import { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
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
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);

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

  const handleStep1Submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (activeTab === 'host') {
      startHosting(nameInput, colorInput);
    } else {
      const clean = normalizeRoomCode(codeInput);
      setCodeInput(clean);
      setPendingJoinCode('');
      joinRoom(clean, nameInput, colorInput);
    }
  };

  const statusPill = () => {
    if (connectionStatus === 'connected') {
      return (
        <span
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]"
          title={brokerName ? `Connected via ${brokerName}` : 'Connected'}
        >
          <Wifi className="w-3.5 h-3.5" />
          Live
        </span>
      );
    }
    if (connectionStatus === 'connecting' || connectionStatus === 'reconnecting') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A]">
          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
          {connectionStatus === 'connecting' ? 'Connecting…' : 'Reconnecting…'}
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

  const isConnectedStep = (mode === 'host' || mode === 'guest') && Boolean(roomCode);

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-[#1F2430]/45 backdrop-blur-[2px]">
      <div
        className="fixed inset-0"
        onClick={() => setRoomModalOpen(false)}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Live Multi-Phone Table"
        className="relative z-10 w-full sm:max-w-md bg-[#FAF7F2] rounded-t-3xl sm:rounded-3xl shadow-2xl border border-[#E5DFD3] overflow-hidden max-h-[92vh] flex flex-col"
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
        <div className="px-4 sm:px-5 py-3.5 bg-white border-b border-[#E5DFD3] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] text-[#1D4ED8] flex items-center justify-center shrink-0">
              <Radio className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-lg font-bold text-[#1F2430] leading-tight truncate">
                Live Table
              </h2>
              <p className="text-xs text-[#525B6E] truncate">
                {isConnectedStep
                  ? mode === 'host'
                    ? 'Hosting multi-phone table'
                    : 'Connected as guest'
                  : 'Sync phones & private cards'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {isConnectedStep && statusPill()}
            <button
              type="button"
              onClick={() => setRoomModalOpen(false)}
              className="p-2 rounded-lg text-[#525B6E] hover:text-[#1F2430] hover:bg-[#F5EFE6] transition"
              aria-label="Close Live Table modal"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-4">
          {connectionError && (
            <div className="rounded-xl bg-[#FFF1F2] border border-[#FECDD3] px-3.5 py-2.5 text-xs font-bold text-[#9F1239]">
              {connectionError}
            </div>
          )}

          {/* STEP 1: DISCONNECTED (Host Table vs Join Table) */}
          {!isConnectedStep && (
            <form onSubmit={handleStep1Submit} className="space-y-4">
              {/* Segmented Toggle */}
              <div className="grid grid-cols-2 gap-1 bg-white p-1 rounded-2xl border border-[#E5DFD3]">
                <button
                  type="button"
                  onClick={() => setActiveTab('host')}
                  className={`py-2 px-3 rounded-xl text-xs sm:text-sm font-bold transition ${
                    activeTab === 'host'
                      ? 'bg-[#1F2430] text-white shadow-2xs'
                      : 'text-[#525B6E] hover:text-[#1F2430] hover:bg-[#F5EFE6]'
                  }`}
                >
                  Host Table
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('join')}
                  className={`py-2 px-3 rounded-xl text-xs sm:text-sm font-bold transition ${
                    activeTab === 'join'
                      ? 'bg-[#1F2430] text-white shadow-2xs'
                      : 'text-[#525B6E] hover:text-[#1F2430] hover:bg-[#F5EFE6]'
                  }`}
                >
                  Join Table
                </button>
              </div>

              {/* Room Code Input (Join Tab Only) */}
              {activeTab === 'join' && (
                <div>
                  <label
                    htmlFor="room-code-input"
                    className="block text-xs font-bold text-[#1F2430] mb-1"
                  >
                    Room Code
                  </label>
                  <input
                    id="room-code-input"
                    type="text"
                    required
                    maxLength={4}
                    value={codeInput}
                    onChange={(e) => setCodeInput(normalizeRoomCode(e.target.value))}
                    placeholder="MINT"
                    autoComplete="off"
                    className="w-full px-4 py-2.5 rounded-xl bg-white text-[#1F2430] border-2 border-[#D3C9B8] font-mono text-2xl font-extrabold tracking-[0.28em] uppercase text-center focus:outline-none focus:ring-2 focus:ring-[#2563EB] focus:border-[#2563EB]"
                  />
                </div>
              )}

              {/* Your Name */}
              <div>
                <label
                  htmlFor="room-name-input"
                  className="block text-xs font-bold text-[#1F2430] mb-1"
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
                  placeholder={activeTab === 'host' ? 'e.g. Alex' : 'e.g. Jordan'}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white text-[#1F2430] border border-[#D3C9B8] text-sm font-bold focus:outline-none focus:ring-2 focus:ring-[#2563EB] focus:border-[#2563EB]"
                />
              </div>

              {/* Compact Color-Dot Row */}
              <div>
                <span className="block text-xs font-bold text-[#1F2430] mb-2">
                  Marker Color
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
                            ? 'border-[#1F2430] ring-2 ring-[#1F2430]/20 scale-105'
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
                  className="w-full py-3 rounded-xl font-bold text-sm text-white bg-[#1D4ED8] hover:bg-[#1E40AF] shadow-xs transition inline-flex items-center justify-center gap-2"
                >
                  <Radio className="w-4 h-4" />
                  Start Live Table
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={normalizeRoomCode(codeInput).length !== 4}
                  className="w-full py-3 rounded-xl font-bold text-sm text-white bg-[#047857] hover:bg-[#065F46] disabled:opacity-50 disabled:cursor-not-allowed shadow-xs transition inline-flex items-center justify-center gap-2"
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
              <div className="cardstock-card rounded-2xl p-4 flex flex-col items-center text-center">
                <div
                  className="w-40 h-40 rounded-2xl bg-white border-2 border-[#1F2430] p-2 shadow-2xs flex items-center justify-center [&>svg]:w-full [&>svg]:h-full"
                  dangerouslySetInnerHTML={{ __html: qrSvg }}
                />

                <div className="mt-3">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#525B6E]">
                    Room Code
                  </span>
                  <div className="font-mono text-4xl font-extrabold tracking-[0.22em] text-[#1F2430] leading-tight">
                    {roomCode}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleCopyJoinLink}
                  className="mt-3 w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] transition"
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
              <div className="cardstock-card rounded-2xl p-3.5">
                <div className="flex items-center justify-between gap-2 mb-2.5">
                  <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#525B6E]">
                    <Users className="w-3.5 h-3.5 text-[#2563EB]" />
                    Players ({members.length}/12)
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {members.map((m) => {
                    const c = getMarkerColor(m.colorId);
                    const isMe = m.id === me?.id;
                    return (
                      <span
                        key={m.id}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold border max-w-full"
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
                            className="w-3 h-3 shrink-0 fill-[#F59E0B] text-[#B45309]"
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
              <div className="rounded-2xl border border-[#E5DFD3] bg-white overflow-hidden">
                <button
                  type="button"
                  onClick={() => setSettingsOpen((prev) => !prev)}
                  className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs font-bold text-[#1F2430] hover:bg-[#FAF7F2] transition"
                  aria-expanded={settingsOpen}
                >
                  <span className="inline-flex items-center gap-2">
                    <SlidersHorizontal className="w-3.5 h-3.5 text-[#525B6E]" />
                    My Profile &amp; Connection
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 text-[#525B6E] transition-transform ${
                      settingsOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {settingsOpen && (
                  <div className="px-3.5 pb-3.5 pt-2 border-t border-[#EDE7DC] space-y-3">
                    {/* Name Update */}
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={nameInput}
                        maxLength={24}
                        onChange={(e) => setNameInput(e.target.value)}
                        aria-label="Update display name"
                        className="flex-1 min-w-0 px-3 py-1.5 rounded-xl bg-white text-[#1F2430] border border-[#D3C9B8] text-sm font-bold focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          updateMyProfile(nameInput, colorInput);
                          setProfileSaved(true);
                          window.setTimeout(() => setProfileSaved(false), 1800);
                        }}
                        className="px-3.5 py-1.5 rounded-xl text-xs font-bold text-white bg-[#1F2430] hover:bg-[#11151D] transition shrink-0"
                      >
                        {profileSaved ? 'Saved' : 'Save'}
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
                                ? 'border-[#1F2430] scale-105'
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
                    <div className="pt-2 border-t border-[#EDE7DC] flex flex-wrap items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={requestSync}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-white border border-[#D3C9B8] text-[#1F2430] hover:bg-[#F5EFE6] transition"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        Sync{brokerName ? ` (${brokerName})` : ''}
                      </button>

                      <button
                        type="button"
                        onClick={endOrLeaveRoom}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-white bg-[#BE123C] hover:bg-[#9F1239] transition"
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
                className="w-full py-2.5 rounded-xl text-sm font-bold text-white bg-[#1F2430] hover:bg-[#11151D] transition"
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
