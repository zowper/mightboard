import mqtt, { type MqttClient } from 'mqtt';
import type { ConnectionStatus } from '../types/room';

export const MQTT_BROKERS = [
  { name: 'HiveMQ', url: 'wss://broker.hivemq.com:8884/mqtt' },
  { name: 'EMQX', url: 'wss://broker.emqx.io:8084/mqtt' },
] as const;

const ROOM_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateRoomCode(): string {
  let code = '';
  const bytes = new Uint8Array(4);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
    for (let i = 0; i < 4; i++) {
      code += ROOM_ALPHABET[bytes[i] % ROOM_ALPHABET.length];
    }
  } else {
    for (let i = 0; i < 4; i++) {
      code += ROOM_ALPHABET[Math.floor(Math.random() * ROOM_ALPHABET.length)];
    }
  }
  return code;
}

export function normalizeRoomCode(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 4);
}

export function generateSessionNonce(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function getRoomTopics(roomCode: string) {
  const code = normalizeRoomCode(roomCode);
  return {
    state: `mightboard/v1/${code}/state`,
    action: `mightboard/v1/${code}/act`,
    privateFor: (memberId: string) => `mightboard/v1/${code}/p/${memberId}`,
  };
}

interface LocalBroadcastMessage {
  senderInstanceId: string;
  topic: string;
  payload: string;
}

export interface RoomTransportOptions {
  roomCode: string;
  subscriptions: string[];
  onMessage: (topic: string, payload: string) => void;
  onStatus: (status: ConnectionStatus, brokerName?: string, error?: string) => void;
  onWake?: () => void;
}

/**
 * Dual-layer room transport:
 * 1. Public WSS MQTT (EMQX primary + HiveMQ automatic failover) for cross-network phones (iOS 5G + Android Wi-Fi).
 * 2. BroadcastChannel mirror for instant zero-latency same-device tabs & offline local testing.
 * Includes automatic iOS Safari visibilitychange reconnect & resync hooks.
 */
export class RoomTransport {
  private readonly roomCode: string;
  private readonly subscriptions: string[];
  private readonly onMessage: (topic: string, payload: string) => void;
  private readonly onStatus: (
    status: ConnectionStatus,
    brokerName?: string,
    error?: string
  ) => void;
  private readonly onWake?: () => void;

  private readonly instanceId = `mb-${Math.random().toString(36).slice(2, 10)}`;
  private client: MqttClient | null = null;
  private bc: BroadcastChannel | null = null;
  private brokerIdx = 0;
  private closed = false;
  private connectTimeoutId: number | null = null;
  private connectedBrokerName = '';

  constructor(opts: RoomTransportOptions) {
    this.roomCode = normalizeRoomCode(opts.roomCode);
    this.subscriptions = opts.subscriptions;
    this.onMessage = opts.onMessage;
    this.onStatus = opts.onStatus;
    this.onWake = opts.onWake;
  }

  start(): void {
    this.closed = false;
    this.setupBroadcastChannel();
    this.setupVisibilityListener();
    this.connectBroker(0);
  }

  private setupBroadcastChannel(): void {
    if (typeof BroadcastChannel === 'undefined') return;
    try {
      this.bc = new BroadcastChannel(`mightboard-room-${this.roomCode}`);
      this.bc.onmessage = (ev: MessageEvent<LocalBroadcastMessage>) => {
        if (this.closed) return;
        const data = ev.data;
        if (!data || data.senderInstanceId === this.instanceId) return;
        if (this.subscriptions.includes(data.topic)) {
          this.onMessage(data.topic, data.payload);
        }
      };
    } catch {
      this.bc = null;
    }
  }

  private handleVisibility = () => {
    if (this.closed || document.visibilityState !== 'visible') return;
    if (this.client && !this.client.connected) {
      this.onStatus('reconnecting', this.connectedBrokerName);
      try {
        this.client.reconnect();
      } catch {
        this.connectBroker(this.brokerIdx);
      }
    }
    this.onWake?.();
  };

  private handleOnline = () => {
    if (this.closed) return;
    if (this.client && !this.client.connected) {
      this.onStatus('reconnecting', this.connectedBrokerName);
      try {
        this.client.reconnect();
      } catch {
        this.connectBroker(this.brokerIdx);
      }
    }
    this.onWake?.();
  };

  private setupVisibilityListener(): void {
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this.handleVisibility);
    }
    if (typeof window !== 'undefined') {
      window.addEventListener('online', this.handleOnline);
    }
  }

  private clearConnectTimeout(): void {
    if (this.connectTimeoutId !== null) {
      window.clearTimeout(this.connectTimeoutId);
      this.connectTimeoutId = null;
    }
  }

  private connectBroker(idx: number): void {
    if (this.closed) return;
    this.brokerIdx = idx;
    const broker = MQTT_BROKERS[idx % MQTT_BROKERS.length];
    this.connectedBrokerName = broker.name;

    this.clearConnectTimeout();
    if (this.client) {
      try {
        this.client.removeAllListeners();
        this.client.end(true);
      } catch {
        // ignore
      }
      this.client = null;
    }

    this.onStatus(idx === 0 ? 'connecting' : 'reconnecting', broker.name);

    const client = mqtt.connect(broker.url, {
      clientId: `mightboard_${this.roomCode}_${Math.random().toString(36).slice(2, 9)}`,
      clean: true,
      connectTimeout: 7000,
      reconnectPeriod: 2500,
      keepalive: 30,
    });
    this.client = client;

    // Failover timer if primary broker does not connect within 7s
    this.connectTimeoutId = window.setTimeout(() => {
      if (this.closed || client.connected) return;
      const nextIdx = idx + 1;
      if (nextIdx < MQTT_BROKERS.length) {
        this.connectBroker(nextIdx);
      } else {
        this.onStatus(
          'error',
          broker.name,
          'Could not reach live sync server. Check internet connection.'
        );
      }
    }, 7000);

    client.on('connect', () => {
      if (this.closed || this.client !== client) return;
      this.clearConnectTimeout();
      if (this.subscriptions.length > 0) {
        client.subscribe(this.subscriptions, { qos: 0 }, () => {
          if (!this.closed && this.client === client) {
            this.onStatus('connected', broker.name);
            this.onWake?.();
          }
        });
      } else {
        this.onStatus('connected', broker.name);
      }
    });

    client.on('message', (topic: string, message: Uint8Array) => {
      if (this.closed || this.client !== client) return;
      const text = new TextDecoder().decode(message);
      this.onMessage(topic, text);
    });

    client.on('reconnect', () => {
      if (!this.closed && this.client === client) {
        this.onStatus('reconnecting', broker.name);
      }
    });

    client.on('offline', () => {
      if (!this.closed && this.client === client) {
        this.onStatus('reconnecting', broker.name);
      }
    });

    client.on('error', () => {
      // Failover timer handles initial failure; reconnect handles transient drops
    });
  }

  publish(topic: string, payload: string, retain = false): void {
    if (this.closed) return;

    // 1. Local BroadcastChannel mirror
    if (this.bc) {
      try {
        const msg: LocalBroadcastMessage = {
          senderInstanceId: this.instanceId,
          topic,
          payload,
        };
        this.bc.postMessage(msg);
      } catch {
        // ignore
      }
    }

    // 2. Remote WSS MQTT publish
    if (this.client && this.client.connected) {
      try {
        this.client.publish(topic, payload, { qos: 0, retain });
      } catch {
        // ignore transient errors
      }
    }
  }

  isConnected(): boolean {
    return Boolean(this.client?.connected);
  }

  destroy(flush = false): void {
    this.closed = true;
    this.clearConnectTimeout();
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.handleVisibility);
    }
    if (typeof window !== 'undefined') {
      window.removeEventListener('online', this.handleOnline);
    }
    if (this.bc) {
      try {
        this.bc.close();
      } catch {
        // ignore
      }
      this.bc = null;
    }
    if (this.client) {
      const client = this.client;
      this.client = null;
      try {
        client.removeAllListeners();
        if (flush && client.connected) {
          // Graceful end allows just-published leave/close/clear-retained packets to flush
          client.end(false);
          window.setTimeout(() => {
            try {
              client.end(true);
            } catch {
              // ignore
            }
          }, 400);
        } else {
          client.end(true);
        }
      } catch {
        // ignore
      }
    }
  }
}
