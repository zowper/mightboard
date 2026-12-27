import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { MarkerColorId } from '../types/game';
import type {
  ConnectionStatus,
  GameActionHandler,
  GuestActionEnvelope,
  PrivateStateEnvelope,
  RoomMember,
  RoomMode,
  RoomStateEnvelope,
} from '../types/room';
import {
  RoomTransport,
  generateRoomCode,
  generateSessionNonce,
  getRoomTopics,
  normalizeRoomCode,
} from '../sync/transport';
import { useParty } from './PartyContext';
import { readStorage, writeStorage } from '../utils/storage';

function getOrCreateDeviceId(): string {
  try {
    const existing = window.sessionStorage.getItem('mightboard:deviceId');
    if (existing) return existing;
    const created = `m-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
    window.sessionStorage.setItem('mightboard:deviceId', created);
    return created;
  } catch {
    return `m-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  }
}

interface RoomContextValue {
  mode: RoomMode;
  isLiveRoom: boolean;
  isHost: boolean;
  isGuest: boolean;
  roomCode: string | null;
  connectionStatus: ConnectionStatus;
  brokerName: string;
  connectionError: string | null;
  me: RoomMember | null;
  members: RoomMember[];
  activeGameSlug: string | null;
  clockOffsetMs: number;
  currentGameId: string | null;
  gamePublicState: unknown | null;
  myPrivateState: unknown | null;

  // Modal & Deep-Link Join State
  roomModalOpen: boolean;
  setRoomModalOpen: (open: boolean) => void;
  pendingJoinCode: string;
  setPendingJoinCode: (code: string) => void;
  preferredName: string;
  preferredColorId: MarkerColorId;

  // Room Lifecycle Actions
  startHosting: (hostName: string, colorId: MarkerColorId) => void;
  joinRoom: (roomCode: string, guestName: string, colorId: MarkerColorId) => void;
  updateMyProfile: (name: string, colorId: MarkerColorId) => void;
  endOrLeaveRoom: () => void;

  // Navigation & Game Sync Bridges
  notifyHostRouteGame: (slug: string | null) => void;
  registerHostGameFollower: (cb: (slug: string | null) => void) => () => void;
  publishGameState: (
    gameId: string,
    publicState: unknown,
    privateByMemberId?: Record<string, unknown | null>
  ) => void;
  sendGameAction: (gameId: string, actionType: string, payload?: unknown) => void;
  subscribeGameActions: (gameId: string, handler: GameActionHandler) => () => void;
  requestSync: () => void;
}

function loadInitialProfileName(): string {
  const stored = readStorage<string>('profileName', 'Player 1') || 'Player 1';
  if (!readStorage<boolean>('migratedProfileName_v1', false)) {
    if (stored.trim().toLowerCase() === 'melinda') {
      writeStorage('profileName', 'Player 1');
      writeStorage('migratedProfileName_v1', true);
      return 'Player 1';
    }
    writeStorage('migratedProfileName_v1', true);
  }
  return stored;
}

const RoomContext = createContext<RoomContextValue | null>(null);

export function RoomProvider({ children }: { children: React.ReactNode }) {
  const {
    getSyncedPartySnapshot,
    applySyncedPartyState,
    syncRoomMembersIntoRoster,
    partySyncVersion,
    setSoundEnabled,
  } = useParty();

  const deviceIdRef = useRef<string>(getOrCreateDeviceId());

  const [preferredName, setPreferredName] = useState<string>(loadInitialProfileName);
  const [preferredColorId, setPreferredColorId] = useState<MarkerColorId>(() =>
    readStorage<MarkerColorId>('profileColor', 'coral')
  );

  const [mode, setMode] = useState<RoomMode>('solo');
  const [roomCode, setRoomCode] = useState<string | null>(null);
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>('disconnected');
  const [brokerName, setBrokerName] = useState<string>('');
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [me, setMe] = useState<RoomMember | null>(null);
  const [members, setMembers] = useState<RoomMember[]>([]);
  const [activeGameSlug, setActiveGameSlug] = useState<string | null>(null);
  const [clockOffsetMs, setClockOffsetMs] = useState<number>(0);

  const [currentGameId, setCurrentGameId] = useState<string | null>(null);
  const [gamePublicState, setGamePublicState] = useState<unknown | null>(null);
  const [myPrivateState, setMyPrivateState] = useState<unknown | null>(null);

  const [roomModalOpen, setRoomModalOpen] = useState<boolean>(false);
  const [pendingJoinCode, setPendingJoinCode] = useState<string>('');

  // Internal mutable refs for synchronous Host publishing without stale closures
  const transportRef = useRef<RoomTransport | null>(null);
  const modeRef = useRef<RoomMode>('solo');
  const roomCodeRef = useRef<string | null>(null);
  const sessionNonceRef = useRef<string>('');
  const seqRef = useRef<number>(0);
  const meRef = useRef<RoomMember | null>(null);
  const membersRef = useRef<RoomMember[]>([]);
  const activeGameSlugRef = useRef<string | null>(null);
  const cachedGameIdRef = useRef<string | null>(null);
  const cachedPublicRef = useRef<unknown | null>(null);
  const cachedPrivateMapRef = useRef<Record<string, unknown | null>>({});
  const lastGamePublishSigRef = useRef<string>('');
  const lastPrivateSigByMemberRef = useRef<Record<string, string>>({});
  const lastReceivedSeqRef = useRef<number>(-1);
  const lastPrivateSeqRef = useRef<number>(-1);
  const guestSessionNonceRef = useRef<string | null>(null);
  const guestCurrentGameIdRef = useRef<string | null>(null);
  const lastAutoRejoinAtRef = useRef<number>(0);
  const guestJoinTimeoutRef = useRef<number | null>(null);
  const followerCbRef = useRef<((slug: string | null) => void) | null>(null);
  const lastFollowedSlugRef = useRef<string | null>(null);
  const actionHandlersRef = useRef<Map<string, Set<GameActionHandler>>>(new Map());
  const partySnapshotRef = useRef(getSyncedPartySnapshot);
  partySnapshotRef.current = getSyncedPartySnapshot;

  // Note: modeRef, roomCodeRef, meRef, and membersRef are updated imperatively in every
  // lifecycle & message handler (never clobbered during render) so concurrent multi-phone
  // joins can never be wiped by an in-flight React re-render.

  const clearGuestJoinTimeout = () => {
    if (guestJoinTimeoutRef.current !== null) {
      window.clearTimeout(guestJoinTimeoutRef.current);
      guestJoinTimeoutRef.current = null;
    }
  };

  /**
   * Host helper: publishes full authoritative public RoomStateEnvelope (retain: true).
   */
  const broadcastHostRoomState = useCallback((closed = false) => {
    const transport = transportRef.current;
    const code = roomCodeRef.current;
    const host = meRef.current;
    if (!transport || !code || !host || modeRef.current !== 'host') return;

    seqRef.current += 1;
    const topics = getRoomTopics(code);
    const envelope: RoomStateEnvelope = {
      v: 1,
      roomCode: code,
      sessionNonce: sessionNonceRef.current,
      hostId: host.id,
      hostTime: Date.now(),
      activeGameSlug: activeGameSlugRef.current,
      members: membersRef.current,
      party: partySnapshotRef.current(),
      gameId: cachedGameIdRef.current,
      gamePublic: cachedPublicRef.current,
      seq: seqRef.current,
      closed: closed || undefined,
    };
    transport.publish(topics.state, JSON.stringify(envelope), !closed);
  }, []);

  /**
   * Host helper: publishes a specific member's private secret ONLY to `/p/<memberId>`.
   */
  const publishPrivateToMember = useCallback(
    (memberId: string, force = false) => {
      const transport = transportRef.current;
      const code = roomCodeRef.current;
      if (!transport || !code || modeRef.current !== 'host') return;
      if (memberId === meRef.current?.id) return; // Host reads locally, never needs to publish own secret over network

      const payload =
        Object.prototype.hasOwnProperty.call(cachedPrivateMapRef.current, memberId)
          ? cachedPrivateMapRef.current[memberId]
          : null;

      const sig = JSON.stringify({
        g: cachedGameIdRef.current,
        p: payload,
      });
      if (!force && lastPrivateSigByMemberRef.current[memberId] === sig) {
        return;
      }
      lastPrivateSigByMemberRef.current[memberId] = sig;

      seqRef.current += 1;
      const topics = getRoomTopics(code);
      const env: PrivateStateEnvelope = {
        v: 1,
        roomCode: code,
        sessionNonce: sessionNonceRef.current,
        targetMemberId: memberId,
        gameId: cachedGameIdRef.current,
        payload,
        seq: seqRef.current,
      };
      transport.publish(topics.privateFor(memberId), JSON.stringify(env), true);
    },
    []
  );

  /**
   * Guest helper: sends an action envelope to Host's `/act` topic.
   */
  const sendEnvelopeToHost = useCallback(
    (
      kind: GuestActionEnvelope['kind'],
      extra?: { gameId?: string | null; actionType?: string; payload?: unknown }
    ) => {
      const transport = transportRef.current;
      const code = roomCodeRef.current;
      const selfMember = meRef.current;
      if (!transport || !code || !selfMember || modeRef.current !== 'guest') return;

      const topics = getRoomTopics(code);
      const env: GuestActionEnvelope = {
        v: 1,
        roomCode: code,
        from: selfMember,
        kind,
        gameId: extra?.gameId ?? null,
        actionType: extra?.actionType,
        payload: extra?.payload,
        sentAt: Date.now(),
      };
      transport.publish(topics.action, JSON.stringify(env), false);
    },
    []
  );

  /**
   * Host message handler (receives Guest actions on `/act`).
   */
  const handleHostIncoming = useCallback(
    (_topic: string, raw: string) => {
      let msg: GuestActionEnvelope;
      try {
        msg = JSON.parse(raw) as GuestActionEnvelope;
      } catch {
        return;
      }
      if (!msg || msg.v !== 1 || !msg.from?.id) return;
      if (msg.from.id === meRef.current?.id) return;

      const now = Date.now();
      const incomingMember: RoomMember = {
        id: msg.from.id,
        name: msg.from.name?.trim() || 'Guest',
        colorId: msg.from.colorId || 'cobalt',
        isHost: false,
        joinedAt: msg.from.joinedAt || now,
        lastSeenAt: now,
        connected: msg.kind !== 'leave',
      };

      if (msg.kind === 'join' || msg.kind === 'update-profile') {
        const existingIdx = membersRef.current.findIndex(
          (m) => m.id === incomingMember.id
        );
        let updated: RoomMember[];
        if (existingIdx >= 0) {
          updated = membersRef.current.map((m, idx) =>
            idx === existingIdx
              ? {
                  ...m,
                  name: incomingMember.name,
                  colorId: incomingMember.colorId,
                  lastSeenAt: now,
                  connected: true,
                }
              : m
          );
        } else {
          if (membersRef.current.length >= 12) return;
          updated = [...membersRef.current, incomingMember];
        }
        membersRef.current = updated;
        setMembers(updated);
        syncRoomMembersIntoRoster(updated);
        broadcastHostRoomState(false);
        publishPrivateToMember(incomingMember.id, true);
        return;
      }

      if (msg.kind === 'leave') {
        const updated = membersRef.current.filter((m) => m.id !== incomingMember.id);
        membersRef.current = updated;
        setMembers(updated);
        syncRoomMembersIntoRoster(updated);
        broadcastHostRoomState(false);
        return;
      }

      if (msg.kind === 'request-sync') {
        // Ensure guest is in roster if they woke up after reconnect
        const exists = membersRef.current.some((m) => m.id === incomingMember.id);
        if (!exists && membersRef.current.length < 12) {
          const updated = [...membersRef.current, incomingMember];
          membersRef.current = updated;
          setMembers(updated);
          syncRoomMembersIntoRoster(updated);
        }
        broadcastHostRoomState(false);
        publishPrivateToMember(incomingMember.id, true);
        return;
      }

      if (msg.kind === 'heartbeat') {
        membersRef.current = membersRef.current.map((m) =>
          m.id === incomingMember.id ? { ...m, lastSeenAt: now, connected: true } : m
        );
        return;
      }

      if (msg.kind === 'game-action' && msg.actionType) {
        const gid = msg.gameId || cachedGameIdRef.current;
        if (!gid) return;
        const handlers = actionHandlersRef.current.get(gid);
        if (handlers) {
          handlers.forEach((fn) => {
            try {
              fn(incomingMember, msg.actionType!, msg.payload);
            } catch {
              // Isolate handler errors
            }
          });
        }
      }
    },
    [broadcastHostRoomState, publishPrivateToMember, syncRoomMembersIntoRoster]
  );

  /**
   * Guest message handler (receives public `/state` and own private `/p/<me.id>`).
   */
  const handleGuestIncoming = useCallback(
    (topic: string, raw: string) => {
      if (!raw) return;
      const code = roomCodeRef.current;
      const selfMember = meRef.current;
      if (!code || !selfMember) return;
      const topics = getRoomTopics(code);

      if (topic === topics.state) {
        let env: RoomStateEnvelope;
        try {
          env = JSON.parse(raw) as RoomStateEnvelope;
        } catch {
          return;
        }
        if (!env || env.v !== 1 || env.roomCode !== code) return;

        // Ignore stale retained closed room unless it matches our active session
        if (env.closed) {
          if (
            guestSessionNonceRef.current &&
            env.sessionNonce === guestSessionNonceRef.current
          ) {
            clearGuestJoinTimeout();
            transportRef.current?.destroy(false);
            transportRef.current = null;
            modeRef.current = 'solo';
            roomCodeRef.current = null;
            meRef.current = null;
            membersRef.current = [];
            guestSessionNonceRef.current = null;
            guestCurrentGameIdRef.current = null;
            lastReceivedSeqRef.current = -1;
            lastPrivateSeqRef.current = -1;
            lastFollowedSlugRef.current = null;
            setMode('solo');
            setRoomCode(null);
            setMe(null);
            setMembers([]);
            setCurrentGameId(null);
            setGamePublicState(null);
            setMyPrivateState(null);
            setConnectionStatus('disconnected');
            setConnectionError('The Host ended this Live Table.');
          }
          return;
        }

        // Ignore out-of-order older seqs from the same session
        if (
          guestSessionNonceRef.current === env.sessionNonce &&
          env.seq <= lastReceivedSeqRef.current
        ) {
          return;
        }
        if (guestSessionNonceRef.current !== env.sessionNonce) {
          guestSessionNonceRef.current = env.sessionNonce;
          lastPrivateSeqRef.current = -1;
          setMyPrivateState(null);
        }
        if (guestCurrentGameIdRef.current !== env.gameId) {
          guestCurrentGameIdRef.current = env.gameId;
          setMyPrivateState(null);
        }
        lastReceivedSeqRef.current = env.seq;
        clearGuestJoinTimeout();
        setConnectionError(null);

        const offset = env.hostTime - Date.now();
        setClockOffsetMs(offset);
        membersRef.current = env.members;
        setMembers(env.members);
        setActiveGameSlug(env.activeGameSlug);
        setCurrentGameId(env.gameId);
        setGamePublicState(env.gamePublic);

        if (env.party) {
          applySyncedPartyState(env.party, offset);
        }

        // If Host's retained /state doesn't include us yet, immediately nudge a join (debounced 1s)
        const iAmSeated = env.members.some((m) => m.id === selfMember.id);
        if (!iAmSeated && Date.now() - lastAutoRejoinAtRef.current > 1000) {
          lastAutoRejoinAtRef.current = Date.now();
          sendEnvelopeToHost('join');
        }

        // Auto-follow Host's active game ONLY when Host changes games
        if (env.activeGameSlug !== lastFollowedSlugRef.current) {
          lastFollowedSlugRef.current = env.activeGameSlug;
          followerCbRef.current?.(env.activeGameSlug);
        }
        return;
      }

      if (topic === topics.privateFor(selfMember.id)) {
        let priv: PrivateStateEnvelope;
        try {
          priv = JSON.parse(raw) as PrivateStateEnvelope;
        } catch {
          return;
        }
        if (!priv || priv.v !== 1 || priv.targetMemberId !== selfMember.id) return;
        if (
          guestSessionNonceRef.current &&
          priv.sessionNonce !== guestSessionNonceRef.current
        ) {
          return;
        }
        if (
          guestSessionNonceRef.current === priv.sessionNonce &&
          priv.seq <= lastPrivateSeqRef.current
        ) {
          return;
        }
        if (
          priv.gameId &&
          guestCurrentGameIdRef.current &&
          priv.gameId !== guestCurrentGameIdRef.current
        ) {
          return;
        }
        lastPrivateSeqRef.current = priv.seq;
        setMyPrivateState(priv.payload ?? null);
      }
    },
    [applySyncedPartyState, sendEnvelopeToHost]
  );

  // Whenever Host's Scorekeeper or Timer updates, immediately broadcast to all Guests
  useEffect(() => {
    if (mode === 'host') {
      broadcastHostRoomState(false);
    }
  }, [mode, partySyncVersion, broadcastHostRoomState]);

  // Guest periodic heartbeat + join retry until Host's authoritative members list confirms our seat
  useEffect(() => {
    if (mode !== 'guest') return;
    const retryId = window.setInterval(() => {
      const selfId = meRef.current?.id;
      const seated = Boolean(
        selfId && membersRef.current.some((m) => m.id === selfId)
      );
      if (!guestSessionNonceRef.current || !seated) {
        sendEnvelopeToHost('join');
        sendEnvelopeToHost('request-sync');
      }
    }, 1500);
    const hbId = window.setInterval(() => {
      if (guestSessionNonceRef.current) {
        sendEnvelopeToHost('heartbeat');
      }
    }, 20000);
    return () => {
      window.clearInterval(retryId);
      window.clearInterval(hbId);
    };
  }, [mode, sendEnvelopeToHost]);

  // Clean up transport on unmount
  useEffect(() => {
    return () => {
      clearGuestJoinTimeout();
      transportRef.current?.destroy();
    };
  }, []);

  const cleanupCurrentRoom = useCallback((clearRetained: boolean) => {
    clearGuestJoinTimeout();
    let shouldFlush = false;
    if (clearRetained && modeRef.current === 'host' && transportRef.current && roomCodeRef.current) {
      const topics = getRoomTopics(roomCodeRef.current);
      // Notify connected guests that table ended, then clear retained state/private topics
      broadcastHostRoomState(true);
      transportRef.current.publish(topics.state, '', true);
      membersRef.current.forEach((m) => {
        if (!m.isHost) {
          transportRef.current?.publish(topics.privateFor(m.id), '', true);
        }
      });
      shouldFlush = true;
    } else if (modeRef.current === 'guest') {
      sendEnvelopeToHost('leave');
      shouldFlush = true;
    }

    transportRef.current?.destroy(shouldFlush);
    transportRef.current = null;
    modeRef.current = 'solo';
    roomCodeRef.current = null;
    sessionNonceRef.current = '';
    guestSessionNonceRef.current = null;
    guestCurrentGameIdRef.current = null;
    lastReceivedSeqRef.current = -1;
    lastPrivateSeqRef.current = -1;
    lastGamePublishSigRef.current = '';
    lastPrivateSigByMemberRef.current = {};
    lastFollowedSlugRef.current = null;
    cachedGameIdRef.current = null;
    cachedPublicRef.current = null;
    cachedPrivateMapRef.current = {};
    membersRef.current = [];
    meRef.current = null;

    setMode('solo');
    setRoomCode(null);
    setConnectionStatus('disconnected');
    setBrokerName('');
    setConnectionError(null);
    setMe(null);
    setMembers([]);
    setCurrentGameId(null);
    setGamePublicState(null);
    setMyPrivateState(null);
  }, [broadcastHostRoomState, sendEnvelopeToHost]);

  const startHosting = useCallback(
    (hostName: string, colorId: MarkerColorId) => {
      cleanupCurrentRoom(true);
      const cleanName = hostName.trim() || 'Host';
      setPreferredName(cleanName);
      setPreferredColorId(colorId);
      writeStorage('profileName', cleanName);
      writeStorage('profileColor', colorId);

      const code = generateRoomCode();
      const nonce = generateSessionNonce();
      const now = Date.now();
      const hostMember: RoomMember = {
        id: deviceIdRef.current,
        name: cleanName,
        colorId,
        isHost: true,
        joinedAt: now,
        lastSeenAt: now,
        connected: true,
      };

      sessionNonceRef.current = nonce;
      seqRef.current = 0;
      modeRef.current = 'host';
      roomCodeRef.current = code;
      meRef.current = hostMember;
      membersRef.current = [hostMember];

      setMode('host');
      setRoomCode(code);
      setMe(hostMember);
      setMembers([hostMember]);
      setConnectionError(null);
      syncRoomMembersIntoRoster([hostMember]);

      const topics = getRoomTopics(code);
      const transport = new RoomTransport({
        roomCode: code,
        subscriptions: [topics.action],
        onMessage: handleHostIncoming,
        onStatus: (status, broker, err) => {
          setConnectionStatus(status);
          if (broker) setBrokerName(broker);
          if (err) setConnectionError(err);
          else if (status === 'connected') setConnectionError(null);
        },
        onWake: () => {
          broadcastHostRoomState(false);
          membersRef.current.forEach((m) => {
            if (!m.isHost) publishPrivateToMember(m.id, true);
          });
        },
      });
      transportRef.current = transport;
      transport.start();
    },
    [
      cleanupCurrentRoom,
      syncRoomMembersIntoRoster,
      handleHostIncoming,
      broadcastHostRoomState,
      publishPrivateToMember,
    ]
  );

  const joinRoom = useCallback(
    (rawCode: string, guestName: string, colorId: MarkerColorId) => {
      const code = normalizeRoomCode(rawCode);
      if (code.length !== 4) {
        setConnectionError('Please enter a 4-character Room Code.');
        return;
      }

      cleanupCurrentRoom(false);
      const cleanName = guestName.trim() || 'Guest';
      setPreferredName(cleanName);
      setPreferredColorId(colorId);
      writeStorage('profileName', cleanName);
      writeStorage('profileColor', colorId);

      // Default Guest timer audio OFF so 12 phones don't simultaneously blast buzzers
      setSoundEnabled(false);

      const now = Date.now();
      const guestMember: RoomMember = {
        id: deviceIdRef.current,
        name: cleanName,
        colorId,
        isHost: false,
        joinedAt: now,
        lastSeenAt: now,
        connected: true,
      };

      modeRef.current = 'guest';
      roomCodeRef.current = code;
      meRef.current = guestMember;
      // Leave membersRef empty until Host's authoritative /state confirms our seat
      membersRef.current = [];
      guestSessionNonceRef.current = null;
      lastAutoRejoinAtRef.current = 0;
      lastReceivedSeqRef.current = -1;
      lastFollowedSlugRef.current = null;

      setMode('guest');
      setRoomCode(code);
      setMe(guestMember);
      setMembers([guestMember]);
      setConnectionError(null);

      const topics = getRoomTopics(code);
      const transport = new RoomTransport({
        roomCode: code,
        subscriptions: [topics.state, topics.privateFor(guestMember.id)],
        onMessage: handleGuestIncoming,
        onStatus: (status, broker, err) => {
          setConnectionStatus(status);
          if (broker) setBrokerName(broker);
          if (err) setConnectionError(err);
        },
        onWake: () => {
          sendEnvelopeToHost('join');
          sendEnvelopeToHost('request-sync');
        },
      });
      transportRef.current = transport;
      transport.start();

      // Immediate BroadcastChannel join pulse for same-device instant discovery
      window.setTimeout(() => {
        if (modeRef.current === 'guest' && roomCodeRef.current === code) {
          sendEnvelopeToHost('join');
          sendEnvelopeToHost('request-sync');
        }
      }, 150);

      // Show helpful message if no Host responds within 9s
      clearGuestJoinTimeout();
      guestJoinTimeoutRef.current = window.setTimeout(() => {
        if (
          modeRef.current === 'guest' &&
          roomCodeRef.current === code &&
          !guestSessionNonceRef.current
        ) {
          setConnectionError(
            `Still waiting for Host of room ${code}… double-check the 4-letter code or ask the Host to tap "Live Table".`
          );
        }
      }, 9000);
    },
    [cleanupCurrentRoom, setSoundEnabled, handleGuestIncoming, sendEnvelopeToHost]
  );

  const updateMyProfile = useCallback(
    (name: string, colorId: MarkerColorId) => {
      const cleanName = name.trim() || (modeRef.current === 'host' ? 'Host' : 'Guest');
      setPreferredName(cleanName);
      setPreferredColorId(colorId);
      writeStorage('profileName', cleanName);
      writeStorage('profileColor', colorId);

      if (!meRef.current) return;
      const updatedMe: RoomMember = {
        ...meRef.current,
        name: cleanName,
        colorId,
      };
      meRef.current = updatedMe;
      setMe(updatedMe);

      if (modeRef.current === 'host') {
        const updated = membersRef.current.map((m) =>
          m.id === updatedMe.id ? updatedMe : m
        );
        membersRef.current = updated;
        setMembers(updated);
        syncRoomMembersIntoRoster(updated);
        broadcastHostRoomState(false);
      } else if (modeRef.current === 'guest') {
        sendEnvelopeToHost('update-profile');
      }
    },
    [syncRoomMembersIntoRoster, broadcastHostRoomState, sendEnvelopeToHost]
  );

  const endOrLeaveRoom = useCallback(() => {
    cleanupCurrentRoom(true);
  }, [cleanupCurrentRoom]);

  const notifyHostRouteGame = useCallback(
    (slug: string | null) => {
      activeGameSlugRef.current = slug;
      setActiveGameSlug(slug);
      if (modeRef.current === 'host') {
        if (cachedGameIdRef.current !== slug) {
          cachedGameIdRef.current = slug;
          cachedPublicRef.current = null;
          cachedPrivateMapRef.current = {};
          lastGamePublishSigRef.current = '';
          lastPrivateSigByMemberRef.current = {};
          setCurrentGameId(slug);
          setGamePublicState(null);
          setMyPrivateState(null);
        }
        broadcastHostRoomState(false);
      }
    },
    [broadcastHostRoomState]
  );

  const registerHostGameFollower = useCallback(
    (cb: (slug: string | null) => void) => {
      followerCbRef.current = cb;
      return () => {
        if (followerCbRef.current === cb) {
          followerCbRef.current = null;
        }
      };
    },
    []
  );

  const publishGameState = useCallback(
    (
      gameId: string,
      publicState: unknown,
      privateByMemberId?: Record<string, unknown | null>
    ) => {
      if (modeRef.current !== 'host') return;

      cachedGameIdRef.current = gameId;
      cachedPublicRef.current = publicState;
      if (privateByMemberId) {
        cachedPrivateMapRef.current = privateByMemberId;
      }

      // Host reads their own private payload locally so Host can play seamlessly!
      const hostId = meRef.current?.id;
      if (hostId && privateByMemberId) {
        const hostSecret = Object.prototype.hasOwnProperty.call(
          privateByMemberId,
          hostId
        )
          ? privateByMemberId[hostId]
          : null;
        const hostSig = JSON.stringify({ g: gameId, p: hostSecret });
        if (lastPrivateSigByMemberRef.current[hostId] !== hostSig) {
          lastPrivateSigByMemberRef.current[hostId] = hostSig;
          setMyPrivateState(hostSecret);
        }
      }

      const publicSig = JSON.stringify({ g: gameId, s: publicState });
      if (publicSig !== lastGamePublishSigRef.current) {
        lastGamePublishSigRef.current = publicSig;
        setCurrentGameId(gameId);
        setGamePublicState(publicState);
        broadcastHostRoomState(false);
      }

      if (privateByMemberId) {
        membersRef.current.forEach((m) => {
          if (!m.isHost) {
            publishPrivateToMember(m.id, false);
          }
        });
      }
    },
    [broadcastHostRoomState, publishPrivateToMember]
  );

  const sendGameAction = useCallback(
    (gameId: string, actionType: string, payload?: unknown) => {
      if (modeRef.current === 'guest') {
        sendEnvelopeToHost('game-action', { gameId, actionType, payload });
      }
    },
    [sendEnvelopeToHost]
  );

  const subscribeGameActions = useCallback(
    (gameId: string, handler: GameActionHandler) => {
      let set = actionHandlersRef.current.get(gameId);
      if (!set) {
        set = new Set();
        actionHandlersRef.current.set(gameId, set);
      }
      set.add(handler);
      return () => {
        const existing = actionHandlersRef.current.get(gameId);
        existing?.delete(handler);
      };
    },
    []
  );

  const requestSync = useCallback(() => {
    if (modeRef.current === 'guest') {
      sendEnvelopeToHost('request-sync');
    } else if (modeRef.current === 'host') {
      broadcastHostRoomState(false);
    }
  }, [sendEnvelopeToHost, broadcastHostRoomState]);

  const value = useMemo<RoomContextValue>(
    () => ({
      mode,
      isLiveRoom: mode !== 'solo',
      isHost: mode === 'solo' || mode === 'host',
      isGuest: mode === 'guest',
      roomCode,
      connectionStatus,
      brokerName,
      connectionError,
      me,
      members,
      activeGameSlug,
      clockOffsetMs,
      currentGameId,
      gamePublicState,
      myPrivateState,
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
      notifyHostRouteGame,
      registerHostGameFollower,
      publishGameState,
      sendGameAction,
      subscribeGameActions,
      requestSync,
    }),
    [
      mode,
      roomCode,
      connectionStatus,
      brokerName,
      connectionError,
      me,
      members,
      activeGameSlug,
      clockOffsetMs,
      currentGameId,
      gamePublicState,
      myPrivateState,
      roomModalOpen,
      pendingJoinCode,
      preferredName,
      preferredColorId,
      startHosting,
      joinRoom,
      updateMyProfile,
      endOrLeaveRoom,
      notifyHostRouteGame,
      registerHostGameFollower,
      publishGameState,
      sendGameAction,
      subscribeGameActions,
      requestSync,
    ]
  );

  return <RoomContext.Provider value={value}>{children}</RoomContext.Provider>;
}

export function useRoom(): RoomContextValue {
  const ctx = useContext(RoomContext);
  if (!ctx) {
    throw new Error('useRoom must be used within a RoomProvider');
  }
  return ctx;
}
