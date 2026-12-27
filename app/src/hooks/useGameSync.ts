import { useCallback, useEffect, useRef } from 'react';
import { useRoom } from '../context/RoomContext';
import type { GameActionHandler, UseGameSyncResult } from '../types/room';

/**
 * Clean React hook for all 20 Mightboard Games companion modules to participate in
 * Live Multi-Phone Table Sync with strict Host-authoritative privacy isolation.
 *
 * - In Solo mode (`mode === 'solo'`): `isHost` is `true`, `isLiveRoom` is `false`,
 *   `publishState` & `sendAction` are safe no-ops — existing single-device play works 100% unchanged!
 * - In Host mode (`mode === 'host'`): `publishState(publicState, privateByMemberId)` broadcasts
 *   public table state + per-player secrets (Host gets `myPrivate` locally without seeing others' secrets),
 *   and `onAction` receives guest actions.
 * - In Guest mode (`mode === 'guest'`): receives `publicState` and strictly its own `myPrivate`,
 *   and calls `sendAction(type, payload)` to interact with the Host.
 */
export function useGameSync<TPublic, TPrivate = unknown>(
  gameId: string
): UseGameSyncResult<TPublic, TPrivate> {
  const room = useRoom();
  const {
    subscribeGameActions,
    publishGameState,
    sendGameAction,
    requestSync,
  } = room;
  const actionHandlerRef = useRef<GameActionHandler | null>(null);

  useEffect(() => {
    return subscribeGameActions(gameId, (from, type, payload) => {
      actionHandlerRef.current?.(from, type, payload);
    });
  }, [subscribeGameActions, gameId]);

  const publishState = useCallback(
    (
      publicState: TPublic,
      privateByMemberId?: Record<string, TPrivate | null>
    ) => {
      publishGameState(
        gameId,
        publicState,
        privateByMemberId as Record<string, unknown | null> | undefined
      );
    },
    [publishGameState, gameId]
  );

  const sendAction = useCallback(
    (type: string, payload?: unknown) => {
      sendGameAction(gameId, type, payload);
    },
    [sendGameAction, gameId]
  );

  const onAction = useCallback((handler: GameActionHandler) => {
    actionHandlerRef.current = handler;
  }, []);

  const claimSeat = useCallback(() => {
    requestSync();
  }, [requestSync]);

  const matchesGame = room.currentGameId === gameId;

  return {
    mode: room.mode,
    isLiveRoom: room.isLiveRoom,
    isHost: room.isHost,
    isGuest: room.isGuest,
    roomCode: room.roomCode,
    me: room.me,
    members: room.members,
    clockOffsetMs: room.clockOffsetMs,
    publicState: matchesGame ? (room.gamePublicState as TPublic | null) : null,
    myPrivate: matchesGame ? (room.myPrivateState as TPrivate | null) : null,
    publishState,
    sendAction,
    onAction,
    claimSeat,
  };
}
