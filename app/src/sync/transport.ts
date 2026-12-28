import type { IClientOptions, MqttClient } from 'mqtt';
import type { ConnectionStatus } from '../types/room';

export const MQTT_BROKERS = [
  { name: 'HiveMQ', url: 'wss://broker.hivemq.com:8884/mqtt' },
  { name: 'EMQX', url: 'wss://broker.emqx.io:8084/mqtt' },
] as const;

const ROOM_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const FAILOVER_WATCHDOG_MS = 7000;

type MqttModule = typeof import('mqtt');
let mqttModulePromise: Promise<MqttModule> | null = null;

function loadMqtt(): Promise<MqttModule> {
  if (!mqttModulePromise) {
    mqttModulePromise = import('mqtt').then((mod) => {
      const resolved = (mod as MqttModule & { default?: MqttModule }).default ?? mod;
      return resolved;
    });
  }
  return mqttModulePromise;
}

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
    privateFor: (privateToken: string) =>
      `mightboard/v1/${code}/p/${privateToken}`,
  };
}

interface LocalBroadcastMessage {
  senderInstanceId: string;
  topic: string;
  payload: string;
}

export interface RoomWillOptions {
  topic: string;
  payload: string;
  qos?: 0 | 1 | 2;
  retain?: boolean;
}

export interface RoomTransportOptions {
  roomCode: string;
  subscriptions: string[];
  initialBrokerIdx?: number;
  will?: RoomWillOptions;
  onMessage: (topic: string, payload: string) => void;
  onStatus: (
    status: ConnectionStatus,
    brokerName?: string,
    error?: string,
    brokerIdx?: number
  ) => void;
  onWake?: () => void;
}

function clampBrokerIdx(idx: number | undefined): number {
  if (typeof idx !== 'number' || !Number.isFinite(idx)) return 0;
  const intIdx = Math.trunc(idx);
  if (intIdx < 0 || intIdx >= MQTT_BROKERS.length) return 0;
  return intIdx;
}

/**
 * Dual-layer room transport:
 * 1. Public WSS MQTT (HiveMQ / EMQX with bidirectional wrap-around failover) for cross-network phones.
 * 2. BroadcastChannel mirror for instant zero-latency same-device tabs & offline local testing.
 * Includes automatic iOS Safari visibilitychange reconnect, mid-game failover watchdog, and MQTT LWT.
 */
export class RoomTransport {
  private readonly roomCode: string;
  private readonly subscriptions: string[];
  private readonly initialBrokerIdx: number;
  private readonly will?: RoomWillOptions;
  private readonly onMessage: (topic: string, payload: string) => void;
  private readonly onStatus: (
    status: ConnectionStatus,
    brokerName?: string,
    error?: string,
    brokerIdx?: number
  ) => void;
  private readonly onWake?: () => void;

  private readonly instanceId = `mb-${Math.random().toString(36).slice(2, 10)}`;
  private client: MqttClient | null = null;
  private bc: BroadcastChannel | null = null;
  private brokerIdx = 0;
  private brokersTriedInCycle = 0;
  private hasEverConnected = false;
  private closed = false;
  private connectGen = 0;
  private watchdogId: number | null = null;
  private connectedBrokerName = '';

  constructor(opts: RoomTransportOptions) {
    this.roomCode = normalizeRoomCode(opts.roomCode);
    this.subscriptions = opts.subscriptions;
    this.initialBrokerIdx = clampBrokerIdx(opts.initialBrokerIdx);
    this.brokerIdx = this.initialBrokerIdx;
    this.will = opts.will;
    this.onMessage = opts.onMessage;
    this.onStatus = opts.onStatus;
    this.onWake = opts.onWake;
  }

  start(): void {
    this.closed = false;
    this.brokersTriedInCycle = 0;
    this.hasEverConnected = false;
    this.setupBroadcastChannel();
    this.setupVisibilityListener();
    void this.connectBroker(this.initialBrokerIdx);
  }

  reconnect(): void {
    if (this.closed) return;
    if (this.client?.connected) {
      this.onStatus(
        'connected',
        this.connectedBrokerName,
        undefined,
        this.brokerIdx
      );
      this.onWake?.();
      return;
    }
    this.brokersTriedInCycle = 0;
    void this.connectBroker(this.brokerIdx);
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
    if (!this.client || !this.client.connected) {
      this.brokersTriedInCycle = 0;
      this.onStatus(
        'reconnecting',
        this.connectedBrokerName,
        undefined,
        this.brokerIdx
      );
      if (this.client) {
        this.startWatchdog();
        try {
          this.client.reconnect();
        } catch {
          void this.connectBroker(this.brokerIdx);
        }
      } else {
        void this.connectBroker(this.brokerIdx);
      }
    }
    this.onWake?.();
  };

  private handleOnline = () => {
    if (this.closed) return;
    if (!this.client || !this.client.connected) {
      this.brokersTriedInCycle = 0;
      this.onStatus(
        'reconnecting',
        this.connectedBrokerName,
        undefined,
        this.brokerIdx
      );
      if (this.client) {
        this.startWatchdog();
        try {
          this.client.reconnect();
        } catch {
          void this.connectBroker(this.brokerIdx);
        }
      } else {
        void this.connectBroker(this.brokerIdx);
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

  private clearWatchdog(): void {
    if (this.watchdogId !== null) {
      window.clearTimeout(this.watchdogId);
      this.watchdogId = null;
    }
  }

  private startWatchdog(): void {
    // Only start if no watchdog is currently armed; never reset on 2.5s mqtt.js 'reconnect' ticks
    if (this.closed || this.watchdogId !== null) return;
    const expectedGen = this.connectGen;
    this.watchdogId = window.setTimeout(() => {
      this.watchdogId = null;
      if (this.closed || this.connectGen !== expectedGen) return;
      if (this.client?.connected) return;

      this.brokersTriedInCycle += 1;
      if (this.brokersTriedInCycle < MQTT_BROKERS.length) {
        const nextIdx = (this.brokerIdx + 1) % MQTT_BROKERS.length;
        void this.connectBroker(nextIdx);
      } else {
        const currentBroker = MQTT_BROKERS[this.brokerIdx % MQTT_BROKERS.length];
        this.onStatus(
          'error',
          currentBroker.name,
          'Could not reach Live Table server. Check internet connection.',
          this.brokerIdx
        );
      }
    }, FAILOVER_WATCHDOG_MS);
  }

  private teardownClient(prevClient: MqttClient | null): void {
    if (!prevClient) return;
    try {
      prevClient.removeAllListeners();
      prevClient.on('error', () => {});
      // Graceful DISCONNECT when connected so broker failover does not trigger Host LWT
      if (prevClient.connected) {
        prevClient.end(false);
      } else {
        prevClient.end(true);
      }
    } catch {
      // ignore
    }
  }

  private async connectBroker(idx: number): Promise<void> {
    if (this.closed) return;
    const gen = ++this.connectGen;
    const normalizedIdx =
      ((idx % MQTT_BROKERS.length) + MQTT_BROKERS.length) % MQTT_BROKERS.length;
    this.brokerIdx = normalizedIdx;
    const broker = MQTT_BROKERS[normalizedIdx];
    this.connectedBrokerName = broker.name;

    this.clearWatchdog();
    const prevClient = this.client;
    this.client = null;
    this.teardownClient(prevClient);

    const statusKind: ConnectionStatus =
      !this.hasEverConnected && this.brokersTriedInCycle === 0
        ? 'connecting'
        : 'reconnecting';
    this.onStatus(statusKind, broker.name, undefined, normalizedIdx);

    let mqttLib: MqttModule;
    try {
      mqttLib = await loadMqtt();
    } catch {
      if (!this.closed && this.connectGen === gen) {
        this.onStatus(
          'error',
          broker.name,
          'Could not load Live Table transport.',
          normalizedIdx
        );
      }
      return;
    }

    if (this.closed || this.connectGen !== gen) return;

    const connectOpts: IClientOptions = {
      clientId: `mightboard_${this.roomCode}_${Math.random().toString(36).slice(2, 9)}`,
      clean: true,
      connectTimeout: FAILOVER_WATCHDOG_MS,
      reconnectPeriod: 2500,
      keepalive: 30,
    };
    if (this.will) {
      connectOpts.will = {
        topic: this.will.topic,
        payload: this.will.payload,
        qos: this.will.qos ?? 0,
        retain: this.will.retain ?? false,
      };
    }

    const client = mqttLib.connect(broker.url, connectOpts);
    this.client = client;

    // Arm unified 7000ms watchdog for initial connect & subsequent mid-game drops
    this.startWatchdog();

    client.on('connect', () => {
      if (this.closed || this.client !== client) return;
      this.clearWatchdog();
      this.brokersTriedInCycle = 0;
      this.hasEverConnected = true;
      if (this.subscriptions.length > 0) {
        client.subscribe(this.subscriptions, { qos: 0 }, () => {
          if (!this.closed && this.client === client) {
            this.onStatus('connected', broker.name, undefined, normalizedIdx);
            this.onWake?.();
          }
        });
      } else {
        this.onStatus('connected', broker.name, undefined, normalizedIdx);
      }
    });

    client.on('message', (topic: string, message: Uint8Array) => {
      if (this.closed || this.client !== client) return;
      const text = new TextDecoder().decode(message);
      this.onMessage(topic, text);
    });

    client.on('reconnect', () => {
      if (!this.closed && this.client === client) {
        this.onStatus('reconnecting', broker.name, undefined, normalizedIdx);
        this.startWatchdog();
      }
    });

    client.on('offline', () => {
      if (!this.closed && this.client === client) {
        this.onStatus('reconnecting', broker.name, undefined, normalizedIdx);
        this.startWatchdog();
      }
    });

    client.on('close', () => {
      if (!this.closed && this.client === client) {
        this.onStatus('reconnecting', broker.name, undefined, normalizedIdx);
        this.startWatchdog();
      }
    });

    client.on('error', () => {
      // Unified 7s watchdog handles broker failover and terminal errors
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
    this.connectGen += 1;
    this.clearWatchdog();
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
        client.on('error', () => {});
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
