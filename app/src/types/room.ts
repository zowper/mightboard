import type { MarkerColorId, Player, Team } from './game';

export type RoomMode = 'solo' | 'host' | 'guest';

export type ConnectionStatus =
  | 'disconnected'
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'error';

export interface RoomMember {
  id: string;
  name: string;
  colorId: MarkerColorId;
  isHost: boolean;
  joinedAt: number;
  lastSeenAt: number;
  connected: boolean;
}

export interface SyncedTimerState {
  duration: number;
  remaining: number;
  running: boolean;
  finished: boolean;
  /** Host wall-clock timestamp (ms) when timer hits 0, if running */
  endAtMs: number | null;
  updatedAtMs: number;
}

export interface SyncedPartyState {
  players: Player[];
  teams: Team[];
  teamMode: boolean;
  timer: SyncedTimerState;
}

export interface RoomStateEnvelope {
  v: 1;
  roomCode: string;
  sessionNonce: string;
  hostId: string;
  hostTime: number;
  activeGameSlug: string | null;
  members: RoomMember[];
  party: SyncedPartyState;
  gameId: string | null;
  gamePublic: unknown | null;
  seq: number;
  closed?: boolean;
}

export interface PrivateStateEnvelope {
  v: 1;
  roomCode: string;
  sessionNonce: string;
  targetMemberId: string;
  gameId: string | null;
  payload: unknown | null;
  seq: number;
  error?: 'room-full';
}

export type GuestActionKind =
  | 'join'
  | 'leave'
  | 'update-profile'
  | 'request-sync'
  | 'heartbeat'
  | 'game-action';

export interface GuestActionEnvelope {
  v: 1;
  roomCode: string;
  from: RoomMember;
  privateToken?: string;
  kind: GuestActionKind;
  gameId?: string | null;
  actionType?: string;
  payload?: unknown;
  sentAt: number;
}

export type GameActionHandler = (
  from: RoomMember,
  type: string,
  payload?: unknown
) => void;

/**
 * Shared Live Multi-Phone Table Sync hook contract for all 20 game companion modules.
 */
export interface UseGameSyncResult<TPublic, TPrivate = unknown> {
  mode: RoomMode;
  isLiveRoom: boolean;
  /** True in 'solo' OR 'host' mode */
  isHost: boolean;
  /** True ONLY when connected as a Guest */
  isGuest: boolean;
  roomCode: string | null;
  me: RoomMember | null;
  /** All connected players in the live room (Host + Guests) */
  members: RoomMember[];
  /** Host clock minus local clock (ms); 0 in Solo/Host modes */
  clockOffsetMs: number;
  publicState: TPublic | null;
  myPrivate: TPrivate | null;
  publishState: (
    publicState: TPublic,
    privateByMemberId?: Record<string, TPrivate | null>
  ) => void;
  sendAction: (type: string, payload?: unknown) => void;
  onAction: (handler: GameActionHandler) => void;
  claimSeat?: () => void;
}
