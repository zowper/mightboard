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
  SyncedPartyState,
} from '../types/room';
import {
  MQTT_BROKERS,
  RoomTransport,
  generateRoomCode,
  generateSessionNonce,
  getRoomTopics,
  normalizeRoomCode,
} from '../sync/transport';
import { usePartyRoster, usePartyTimerActions } from './PartyContext';
import { readStorage, writeStorage } from '../utils/storage';

const DEVICE_ID_STORAGE_KEY = 'mightboard:deviceId';
const MEMBER_PRUNE_AFTER_MS = 60_000;
const MEMBER_PRUNE_CHECK_MS = 10_000;

function getOrCreateDeviceId(): string {
  try {
    const existingLocal = window.localStorage.getItem(DEVICE_ID_STORAGE_KEY);
    if (existingLocal) return existingLocal;

    const existingSession = window.sessionStorage.getItem(DEVICE_ID_STORAGE_KEY);
    if (existingSession) {
      window.localStorage.setItem(DEVICE_ID_STORAGE_KEY, existingSession);
      return existingSession;
    }

    const created = `m-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
    window.localStorage.setItem(DEVICE_ID_STORAGE_KEY, created);
    return created;
  } catch {
    return `m-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  }
}

function generatePrivateToken(): string {
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  }
  return `pt-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 14)}`;
}

interface RoomContextValue {
  mode: RoomMode;
  isLiveRoom: boolean;
  isHost: boolean;
  isGuest: boolean;
  roomCode: string | null;
  connectionStatus: ConnectionStatus;
  brokerName: string;
  brokerIndex: number;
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
  pendingBrokerIndex: number | null;
  setPendingBrokerIndex: (idx: number | null) => void;
  preferredName: string;
  preferredColorId: MarkerColorId;

  // Room Lifecycle Actions
  startHosting: (hostName: string, colorId: MarkerColorId) => void;
  joinRoom: (
    roomCode: string,
    guestName: string,
    colorId: MarkerColorId,
    preferredBrokerIdx?: number
  ) => void;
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
    getSyncedRosterSnapshot,
    applyGuestPartyRoster,
    syncRoomMembersIntoRoster,
    setGuestOverlayActive,
    rosterSyncVersion,
  } = usePartyRoster();
  const {
    getSyncedTimerSnapshot,
    applySyncedTimerState,
    timerSyncVersion,
  } = usePartyTimerActions();

  const deviceIdRef = useRef<string>(getOrCreateDeviceId());

  const [preferredName, setPreferredName] = useState<string>(loadInitialProfileName);
  const [preferredColorId, setPreferredColorId] = useState<MarkerColorId>(() =>
    readStorage<MarkerColorId>('profileColor', 'coral')
  );

  const [mode, setMode] = useState<RoomMode>('solo');
  const [roomCode, setRoomCode] = useState<string | null>(null);
  const [connectionStatus, setConnectionStatus] =
    useState<ConnectionStatus>('disconnected');
  const [brokerName, setBrokerName] = useState<string>('');
  const [brokerIndex, setBrokerIndex] = useState<number>(0);
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [me, setMe] = useState<RoomMember | null>(null);
  const [members, setMembers] = useState<RoomMember[]>([]);
  const [activeGameSlug, setActiveGameSlug] = useState<string | null>(null);
  const [clockOffsetMs, setClockOffsetMs] = useState<number>(0);

  const [currentGameId, setCurrentGameId] = useState<string | null>(null);
  const [gamePublicState, setGamePublicState] = useState<unknown | null>(null);
  const [myPrivateState, setMyPrivateState] = useState<unknown | null>(null);

  const [roomModalOpen, setRoomModalOpen] = useState<boolean>(false);
  const [pendingJoinCode, setPendingJoinCodeState] = useState<string>('');
  const [pendingBrokerIndex, setPendingBrokerIndexState] = useState<number | null>(null);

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
  const privateTokenByMemberIdRef = useRef<Map<string, string>>(new Map());
  const guestPrivateTokenRef = useRef<string | null>(null);
  const pendingBrokerIndexRef = useRef<number | null>(null);
  const lastReceivedSeqRef = useRef<number>(-1);
  const lastPrivateSeqRef = useRef<number>(-1);
  const guestSessionNonceRef = useRef<string | null>(null);
  const guestCurrentGameIdRef = useRef<string | null>(null);
  const lastAutoRejoinAtRef = useRef<number>(0);
  const guestJoinTimeoutRef = useRef<number | null>(null);
  const followerCbRef = useRef<((slug: string | null) => void) | null>(null);
  const lastFollowedSlugRef = useRef<string | null>(null);
  const actionHandlersRef = useRef<Map<string, Set<GameActionHandler>>>(new Map());

  const getSyncedPartySnapshot = useCallback((): SyncedPartyState => {
    const r = getSyncedRosterSnapshot();
    const t = getSyncedTimerSnapshot();
    return {
      players: r.players,
      teams: r.teams,
      teamMode: r.teamMode,
      timer: t,
    };
  }, [getSyncedRosterSnapshot, getSyncedTimerSnapshot]);

  const partySnapshotRef = useRef(getSyncedPartySnapshot);
  partySnapshotRef.current = getSyncedPartySnapshot;

  const setPendingBrokerIndex = useCallback((idx: number | null) => {
    if (
      typeof idx === 'number' &&
      Number.isInteger(idx) &&
      idx >= 0 &&
      idx < MQTT_BROKERS.length
    ) {
      pendingBrokerIndexRef.current = idx;
      setPendingBrokerIndexState(idx);
    } else {
      pendingBrokerIndexRef.current = null;
      setPendingBrokerIndexState(null);
    }
  }, []);

  const setPendingJoinCode = useCallback(
    (code: string) => {
      setPendingJoinCodeState(code);
      if (!code) {
        setPendingBrokerIndex(null);
      }
    },
    [setPendingBrokerIndex]
  );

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
   * Host helper: publishes a specific member's private secret ONLY to `/p/<privateToken>`.
   */
  const publishPrivateToMember = useCallback(
    (memberId: string, force = false) => {
      const transport = transportRef.current;
      const code = roomCodeRef.current;
      if (!transport || !code || modeRef.current !== 'host') return;
      if (memberId === meRef.current?.id) return;

      const privateToken = privateTokenByMemberIdRef.current.get(memberId);
      if (!privateToken) return;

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
      transport.publish(topics.privateFor(privateToken), JSON.stringify(env), true);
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
        privateToken: guestPrivateTokenRef.current ?? undefined,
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

  const cleanupCurrentRoom = useCallback(
    (clearRetained: boolean) => {
      clearGuestJoinTimeout();
      let shouldFlush = false;
      if (
        clearRetained &&
        modeRef.current === 'host' &&
        transportRef.current &&
        roomCodeRef.current
      ) {
        const topics = getRoomTopics(roomCodeRef.current);
        broadcastHostRoomState(true);
        transportRef.current.publish(topics.state, '', true);
        privateTokenByMemberIdRef.current.forEach((token) => {
          transportRef.current?.publish(topics.privateFor(token), '', true);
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
      guestPrivateTokenRef.current = null;
      privateTokenByMemberIdRef.current.clear();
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

      setGuestOverlayActive(false);
      setClockOffsetMs(0);
      setMode('solo');
      setRoomCode(null);
      setConnectionStatus('disconnected');
      setBrokerName('');
      setBrokerIndex(0);
      setConnectionError(null);
      setMe(null);
      setMembers([]);
      setCurrentGameId(null);
      setGamePublicState(null);
      setMyPrivateState(null);
    },
    [broadcastHostRoomState, sendEnvelopeToHost, setGuestOverlayActive]
  );

  /**
   * Host helper: sends a non-retained room-full error directly to Guest's private topic.
   */
  const sendRoomFullError = useCallback(
    (targetMemberId: string, privateToken?: string) => {
      const transport = transportRef.current;
      const code = roomCodeRef.current;
      if (!transport || !code || !privateToken) return;
      seqRef.current += 1;
      const topics = getRoomTopics(code);
      const env: PrivateStateEnvelope = {
        v: 1,
        roomCode: code,
        sessionNonce: sessionNonceRef.current,
        targetMemberId,
        gameId: null,
        payload: null,
        seq: seqRef.current,
        error: 'room-full',
      };
      transport.publish(topics.privateFor(privateToken), JSON.stringify(env), false);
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
      if (msg.roomCode !== roomCodeRef.current) return;
      if (msg.from.id === meRef.current?.id) return;

      const code = roomCodeRef.current;
      if (!code) return;
      const topics = getRoomTopics(code);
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

      const rotateTokenIfNeeded = (memberId: string, nextToken?: string) => {
        if (!nextToken) return;
        const prevToken = privateTokenByMemberIdRef.current.get(memberId);
        if (prevToken && prevToken !== nextToken) {
          transportRef.current?.publish(topics.privateFor(prevToken), '', true);
          delete lastPrivateSigByMemberRef.current[memberId];
        }
        privateTokenByMemberIdRef.current.set(memberId, nextToken);
      };

      if (msg.kind === 'join') {
        const existingIdx = membersRef.current.findIndex(
          (m) => m.id === incomingMember.id
        );
        let updated: RoomMember[];
        if (existingIdx >= 0) {
          rotateTokenIfNeeded(incomingMember.id, msg.privateToken);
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
          if (membersRef.current.length >= 12) {
            sendRoomFullError(incomingMember.id, msg.privateToken);
            return;
          }
          if (msg.privateToken) {
            privateTokenByMemberIdRef.current.set(incomingMember.id, msg.privateToken);
          }
          updated = [...membersRef.current, incomingMember];
        }
        membersRef.current = updated;
        setMembers(updated);
        syncRoomMembersIntoRoster(updated);
        broadcastHostRoomState(false);
        publishPrivateToMember(incomingMember.id, true);
        return;
      }

      const seated = membersRef.current.find((m) => m.id === incomingMember.id);

      if (msg.kind === 'request-sync') {
        if (!seated) {
          if (membersRef.current.length >= 12) {
            sendRoomFullError(incomingMember.id, msg.privateToken);
            return;
          }
          if (msg.privateToken) {
            privateTokenByMemberIdRef.current.set(incomingMember.id, msg.privateToken);
          }
          const updated = [...membersRef.current, incomingMember];
          membersRef.current = updated;
          setMembers(updated);
          syncRoomMembersIntoRoster(updated);
        } else {
          rotateTokenIfNeeded(seated.id, msg.privateToken);
          membersRef.current = membersRef.current.map((m) =>
            m.id === seated.id ? { ...m, lastSeenAt: now, connected: true } : m
          );
        }
        broadcastHostRoomState(false);
        publishPrivateToMember(incomingMember.id, true);
        return;
      }

      // Seated-sender + privateToken validation for update-profile, leave, heartbeat, game-action
      if (!seated) return;
      const registeredToken = privateTokenByMemberIdRef.current.get(seated.id);
      if (registeredToken && msg.privateToken !== registeredToken) {
        return;
      }

      if (msg.kind === 'update-profile') {
        const updated = membersRef.current.map((m) =>
          m.id === seated.id
            ? {
                ...m,
                name: incomingMember.name,
                colorId: incomingMember.colorId,
                lastSeenAt: now,
                connected: true,
              }
            : m
        );
        membersRef.current = updated;
        setMembers(updated);
        syncRoomMembersIntoRoster(updated);
        broadcastHostRoomState(false);
        return;
      }

      if (msg.kind === 'leave') {
        if (registeredToken) {
          transportRef.current?.publish(topics.privateFor(registeredToken), '', true);
          privateTokenByMemberIdRef.current.delete(seated.id);
        }
        delete lastPrivateSigByMemberRef.current[seated.id];
        const updated = membersRef.current.filter((m) => m.id !== seated.id);
        membersRef.current = updated;
        setMembers(updated);
        syncRoomMembersIntoRoster(updated);
        broadcastHostRoomState(false);
        return;
      }

      if (msg.kind === 'heartbeat') {
        membersRef.current = membersRef.current.map((m) =>
          m.id === seated.id ? { ...m, lastSeenAt: now, connected: true } : m
        );
        return;
      }

      if (msg.kind === 'game-action' && msg.actionType) {
        if (
          msg.gameId &&
          cachedGameIdRef.current &&
          msg.gameId !== cachedGameIdRef.current
        ) {
          return;
        }
        const gid = msg.gameId || cachedGameIdRef.current;
        if (!gid) return;

        const authoritativeSender: RoomMember = {
          ...seated,
          lastSeenAt: now,
          connected: true,
        };
        membersRef.current = membersRef.current.map((m) =>
          m.id === seated.id ? authoritativeSender : m
        );

        const handlers = actionHandlersRef.current.get(gid);
        if (handlers) {
          handlers.forEach((fn) => {
            try {
              fn(authoritativeSender, msg.actionType!, msg.payload);
            } catch {
              // Isolate handler errors
            }
          });
        }
      }
    },
    [
      broadcastHostRoomState,
      publishPrivateToMember,
      sendRoomFullError,
      syncRoomMembersIntoRoster,
    ]
  );

  /**
   * Guest message handler (receives public `/state` and own private `/p/<privateToken>`).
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
            cleanupCurrentRoom(false);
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
          applyGuestPartyRoster(
            env.party.players,
            env.party.teams,
            env.party.teamMode
          );
          applySyncedTimerState(env.party.timer, offset);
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

      const guestToken = guestPrivateTokenRef.current;
      if (guestToken && topic === topics.privateFor(guestToken)) {
        let priv: PrivateStateEnvelope;
        try {
          priv = JSON.parse(raw) as PrivateStateEnvelope;
        } catch {
          return;
        }
        if (!priv || priv.v !== 1 || priv.targetMemberId !== selfMember.id) return;
        if (priv.roomCode && priv.roomCode !== code) return;

        if (priv.error === 'room-full') {
          cleanupCurrentRoom(false);
          setConnectionError('This Live Table is full (12/12 players).');
          setConnectionStatus('error');
          return;
        }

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
    [
      applyGuestPartyRoster,
      applySyncedTimerState,
      cleanupCurrentRoom,
      sendEnvelopeToHost,
    ]
  );

  // Whenever Host's Scorekeeper or discrete Timer state updates, immediately broadcast to all Guests
  useEffect(() => {
    if (mode === 'host') {
      broadcastHostRoomState(false);
    }
  }, [mode, rosterSyncVersion, timerSyncVersion, broadcastHostRoomState]);

  // Host 60s lastSeenAt pruning interval (checked every 10s)
  useEffect(() => {
    if (mode !== 'host') return;
    const pruneId = window.setInterval(() => {
      const code = roomCodeRef.current;
      if (!code || modeRef.current !== 'host') return;
      const now = Date.now();
      const stale = membersRef.current.filter(
        (m) => !m.isHost && now - m.lastSeenAt > MEMBER_PRUNE_AFTER_MS
      );
      if (stale.length === 0) return;

      const topics = getRoomTopics(code);
      const staleIds = new Set(stale.map((m) => m.id));
      stale.forEach((m) => {
        const token = privateTokenByMemberIdRef.current.get(m.id);
        if (token) {
          transportRef.current?.publish(topics.privateFor(token), '', true);
          privateTokenByMemberIdRef.current.delete(m.id);
        }
        delete lastPrivateSigByMemberRef.current[m.id];
      });

      const updated = membersRef.current.filter((m) => !staleIds.has(m.id));
      membersRef.current = updated;
      setMembers(updated);
      syncRoomMembersIntoRoster(updated);
      broadcastHostRoomState(false);
    }, MEMBER_PRUNE_CHECK_MS);

    return () => {
      window.clearInterval(pruneId);
    };
  }, [mode, broadcastHostRoomState, syncRoomMembersIntoRoster]);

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

  const startHosting = useCallback(
    (hostName: string, colorId: MarkerColorId) => {
      cleanupCurrentRoom(true);
      setPendingJoinCodeState('');
      setPendingBrokerIndex(null);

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

      setClockOffsetMs(0);
      setMode('host');
      setRoomCode(code);
      setMe(hostMember);
      setMembers([hostMember]);
      setConnectionError(null);
      syncRoomMembersIntoRoster([hostMember]);

      const topics = getRoomTopics(code);
      const hostLwtEnvelope: RoomStateEnvelope = {
        v: 1,
        roomCode: code,
        sessionNonce: nonce,
        hostId: hostMember.id,
        hostTime: now,
        activeGameSlug: activeGameSlugRef.current,
        members: [],
        party: partySnapshotRef.current(),
        gameId: cachedGameIdRef.current,
        gamePublic: cachedPublicRef.current,
        seq: 999999999,
        closed: true,
      };

      const transport = new RoomTransport({
        roomCode: code,
        subscriptions: [topics.action],
        initialBrokerIdx: 0,
        will: {
          topic: topics.state,
          payload: JSON.stringify(hostLwtEnvelope),
          qos: 0,
          retain: true,
        },
        onMessage: handleHostIncoming,
        onStatus: (status, broker, err, idx) => {
          setConnectionStatus(status);
          if (broker) setBrokerName(broker);
          if (typeof idx === 'number') setBrokerIndex(idx);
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
      setPendingBrokerIndex,
      syncRoomMembersIntoRoster,
      handleHostIncoming,
      broadcastHostRoomState,
      publishPrivateToMember,
    ]
  );

  const joinRoom = useCallback(
    (
      rawCode: string,
      guestName: string,
      colorId: MarkerColorId,
      preferredBrokerIdx?: number
    ) => {
      const code = normalizeRoomCode(rawCode);
      if (code.length !== 4) {
        setConnectionError('Please enter a 4-character Room Code.');
        return;
      }

      const startBrokerIdx =
        preferredBrokerIdx ?? pendingBrokerIndexRef.current ?? 0;

      cleanupCurrentRoom(false);
      setPendingBrokerIndex(null);

      const cleanName = guestName.trim() || 'Guest';
      setPreferredName(cleanName);
      setPreferredColorId(colorId);
      writeStorage('profileName', cleanName);
      writeStorage('profileColor', colorId);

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
      const privateToken = generatePrivateToken();

      // Synchronously activate transient Guest overlays (calm audio off by default, never persisted)
      setGuestOverlayActive(true, [guestMember]);

      modeRef.current = 'guest';
      roomCodeRef.current = code;
      meRef.current = guestMember;
      guestPrivateTokenRef.current = privateToken;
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
      const guestLwtEnvelope: GuestActionEnvelope = {
        v: 1,
        roomCode: code,
        from: guestMember,
        privateToken,
        kind: 'leave',
        sentAt: now,
      };

      const transport = new RoomTransport({
        roomCode: code,
        subscriptions: [topics.state, topics.privateFor(privateToken)],
        initialBrokerIdx: startBrokerIdx,
        will: {
          topic: topics.action,
          payload: JSON.stringify(guestLwtEnvelope),
          qos: 0,
          retain: false,
        },
        onMessage: handleGuestIncoming,
        onStatus: (status, broker, err, idx) => {
          setConnectionStatus(status);
          if (broker) setBrokerName(broker);
          if (typeof idx === 'number') setBrokerIndex(idx);
          if (err) setConnectionError(err);
          else if (status === 'connected') setConnectionError(null);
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
    [
      cleanupCurrentRoom,
      setPendingBrokerIndex,
      setGuestOverlayActive,
      handleGuestIncoming,
      sendEnvelopeToHost,
    ]
  );

  const updateMyProfile = useCallback(
    (name: string, colorId: MarkerColorId) => {
      const cleanName =
        name.trim() || (modeRef.current === 'host' ? 'Host' : 'Guest');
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
    const transport = transportRef.current;
    if (transport && !transport.isConnected()) {
      transport.reconnect();
    }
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
      brokerIndex,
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
      pendingBrokerIndex,
      setPendingBrokerIndex,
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
      brokerIndex,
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
      setPendingJoinCode,
      pendingBrokerIndex,
      setPendingBrokerIndex,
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
