import { Client, Message } from 'react-native-paho-mqtt';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  MQTT_ENDPOINTS,
  AlertPayload,
  SystemStatusPayload,
  TankLevelPayload,
  TankStatusPayload,
  PumpStatusPayload,
  Schedule,
} from '../types/mqtt';

const CRITICAL_EVENTS_STORAGE_KEY = 'h2owash-critical-alert-events';
const MAX_STORED_CRITICAL_EVENTS = 20;

type StoredCriticalEvent = {
  code?: string;
  severity?: 'info' | 'warning' | 'error' | 'critical';
  title?: string;
  userMessage?: string;
  hint?: string;
  timestamp?: number;
};

// Almacenamiento en memoria para Paho
const myStorage = {
  data: {} as { [key: string]: string },
  setItem: (key: string, item: string) => {
    myStorage.data[key] = item;
  },
  getItem: (key: string) => myStorage.data[key],
  removeItem: (key: string) => {
    delete myStorage.data[key];
  },
};

const BROKER_URL = 'wss://446ef9a848724a01a6ba898ac69af0df.s1.eu.hivemq.cloud:8884/mqtt';
const MQTT_USERNAME = 'raspih2owashcar';
const MQTT_PASSWORD = 'Mvx11j@20';
const CLIENT_ID = `h2owashmqtt${Math.random().toString(16).slice(2, 10)}`;
const CONNECT_OPTIONS = {
  userName: MQTT_USERNAME,
  password: MQTT_PASSWORD,
  useSSL: true,
  keepAliveInterval: 60,
  cleanSession: true,
  mqttVersion: 4 as const,
  timeout: 30000,
};

type TankLevelListener = (payload: TankLevelPayload) => void;
type PumpStatusListener = (payload: PumpStatusPayload) => void;
type ScheduleListListener = (payload: { schedules: Schedule[] }) => void;
type AlertListener = (payload: AlertPayload) => void;
type SystemStatusListener = (payload: SystemStatusPayload) => void;

class MQTTService {
  private client: Client;
  private callbacks = new Map<string, Set<(payload: any) => void>>();
  private tankLevelListeners = new Set<TankLevelListener>();
  private pumpStatusListeners = new Set<PumpStatusListener>();
  private scheduleListListeners = new Set<ScheduleListListener>();
  private alertListeners = new Set<AlertListener>();
  private systemStatusListeners = new Set<SystemStatusListener>();
  
  private isConnected = false;
  private isSubscribed = false;
  private connectPromise: Promise<void> | null = null;

  constructor() {
    this.client = new Client({
      uri: BROKER_URL,
      clientId: CLIENT_ID,
      storage: myStorage,
    });

    this.client.on('connectionLost', (response) => {
      this.isConnected = false;
      this.isSubscribed = false;
      console.warn('[MQTT] Conexión perdida:', response?.errorMessage);
      setTimeout(() => this.connect().catch(() => {}), 5000);
    });

    this.client.on('messageReceived', (message: Message) => {
      this.handleMessage(message);
    });
  }

  private async subscribeTopics() {
    if (this.isSubscribed) return;

    const topicsToSubscribe = [
      MQTT_ENDPOINTS.TANK_LEVEL,
      MQTT_ENDPOINTS.TANK_STATUS,
      MQTT_ENDPOINTS.SYSTEM_STATUS,
      MQTT_ENDPOINTS.PUMP_STATUS,
      MQTT_ENDPOINTS.ALERTS_TRIGGER,
      MQTT_ENDPOINTS.SCHEDULE_LIST,
      MQTT_ENDPOINTS.HISTORY_DATA,
    ];

    for (const topic of topicsToSubscribe) {
      try {
        await this.client.subscribe(topic, { qos: 1 });
        console.log('[MQTT] Suscrito a:', topic);
      } catch (e) {
        console.error(`[MQTT] Error suscribiendo a ${topic}:`, e);
      }
    }

    this.isSubscribed = true;
  }

  async connect(): Promise<void> {
    if (this.isConnected) return;
    if (this.connectPromise) return this.connectPromise;

    this.connectPromise = (async () => {
      try {
        console.log('[MQTT] Conectando a:', BROKER_URL);
        await this.client.connect(CONNECT_OPTIONS);
        this.isConnected = true;
        await this.subscribeTopics();
        console.log('[MQTT] Conectado y suscrito');
      } catch (error: any) {
        const msg = String(error?.message || error);

        if (msg.includes('AMQJS0011E') || msg.includes('already connected')) {
          this.isConnected = true;
          await this.subscribeTopics();
          return;
        }

        this.isConnected = false;
        this.isSubscribed = false;
        throw error;
      } finally {
        this.connectPromise = null;
      }
    })();

    return this.connectPromise;
  }

  private handleMessage(message: Message) {
    try {
      const topic = message.destinationName;
      const payload = JSON.parse(message.payloadString);

      if (topic === MQTT_ENDPOINTS.TANK_LEVEL) {
        this.emitTankLevel(payload as TankLevelPayload);
      }

      if (topic === MQTT_ENDPOINTS.TANK_STATUS) {
        this.emitTankStatus(payload as TankStatusPayload);
      }

      if (topic === MQTT_ENDPOINTS.PUMP_STATUS) {
        this.emitPumpStatus(payload as PumpStatusPayload);
      }

      if (topic === MQTT_ENDPOINTS.SYSTEM_STATUS) {
        this.emitSystemStatus(payload as SystemStatusPayload);
      }

      if (topic === MQTT_ENDPOINTS.SCHEDULE_LIST) {
        this.emitScheduleList(this.normalizeScheduleList(payload));
      }

      if (topic === MQTT_ENDPOINTS.ALERTS_TRIGGER) {
        this.emitAlert(payload as AlertPayload);
      }

      const callbacks = this.callbacks.get(topic);
      if (callbacks) {
        callbacks.forEach((callback) => callback(payload));
      }
    } catch (error) {
      console.error('[MQTT] Error al procesar mensaje:', error);
    }
  }

  private emitTankStatus(payload: TankStatusPayload) {
    this.emitTankLevel({
      percentage: payload.level,
      timestamp: payload.timestamp,
    });
  }

  private emitTankLevel(payload: TankLevelPayload) {
    this.tankLevelListeners.forEach((listener) => listener(payload));
  }

  private emitPumpStatus(payload: PumpStatusPayload) {
    this.pumpStatusListeners.forEach((listener) => listener(payload));
  }

  private emitScheduleList(payload: { schedules: Schedule[] }) {
    this.scheduleListListeners.forEach((listener) => listener(payload));
  }

  private emitAlert(payload: AlertPayload) {
    const normalizedAlert = this.normalizeAlert(payload);

    this.persistCriticalAlertEvent(normalizedAlert).catch(() => {});
    this.alertListeners.forEach((listener) => listener(normalizedAlert));
  }

  private async persistCriticalAlertEvent(payload: AlertPayload) {
    const code = payload.code ?? payload.error ?? payload.type ?? 'UNKNOWN_ALERT';
    const severity = payload.severity ?? 'warning';
    const isCriticalForFeed = severity === 'critical' || code === 'MAINTENANCE_REQUIRED';

    if (!isCriticalForFeed) {
      return;
    }

    const event: StoredCriticalEvent = {
      code,
      severity,
      title: payload.title,
      userMessage: payload.userMessage,
      hint: payload.hint,
      timestamp: payload.timestamp,
    };

    const currentRaw = await AsyncStorage.getItem(CRITICAL_EVENTS_STORAGE_KEY);
    let current: StoredCriticalEvent[] = [];

    if (currentRaw) {
      try {
        const parsed = JSON.parse(currentRaw);
        current = Array.isArray(parsed) ? (parsed as StoredCriticalEvent[]) : [];
      } catch {
        current = [];
      }
    }

    const deduped = current.filter(
      (item) => !(item.code === event.code && item.timestamp === event.timestamp),
    );
    const updated = [event, ...deduped].slice(0, MAX_STORED_CRITICAL_EVENTS);

    await AsyncStorage.setItem(CRITICAL_EVENTS_STORAGE_KEY, JSON.stringify(updated));
  }

  private emitSystemStatus(payload: SystemStatusPayload) {
    this.systemStatusListeners.forEach((listener) => listener(this.normalizeSystemStatus(payload)));
  }

  private normalizeAlert(payload: unknown): AlertPayload {
    if (!payload || typeof payload !== 'object') {
      return {
        code: 'UNKNOWN_ALERT',
        error: 'UNKNOWN_ALERT',
        severity: 'warning',
        message: 'Se recibió una alerta inválida.',
        details: {},
        timestamp: Date.now(),
      };
    }

    const alert = payload as Record<string, unknown>;
    const code = this.asNonEmptyString(alert.code)
      ?? this.asNonEmptyString(alert.error)
      ?? this.asNonEmptyString(alert.type)
      ?? 'UNKNOWN_ALERT';
    const severity = this.normalizeSeverity(alert.severity);
    const title = this.asNonEmptyString(alert.title)
      ?? this.humanizeCode(code);
    const userMessage = this.asNonEmptyString(alert.userMessage)
      ?? this.asNonEmptyString(alert.message)
      ?? this.asNonEmptyString(alert.cause)
      ?? `Se recibió una alerta: ${code}.`;
    const hint = this.asNonEmptyString(alert.hint);
    const message = this.asNonEmptyString(alert.message)
      ?? this.asNonEmptyString(alert.cause)
      ?? `Alerta recibida: ${code}`;
    const timestamp = this.asNumber(alert.timestamp) ?? Date.now();

    return {
      ...alert,
      code,
      error: this.asNonEmptyString(alert.error) ?? code,
      severity,
      title,
      userMessage,
      hint,
      message,
      details: this.asRecord(alert.details),
      timestamp,
    };
  }

  private humanizeCode(code: string): string {
    const words = code
      .split('_')
      .map((word) => word.toLowerCase())
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1));

    return words.join(' ');
  }

  private normalizeSystemStatus(payload: unknown): SystemStatusPayload {
    if (!payload || typeof payload !== 'object') {
      return {
        status: 'offline',
        alive: false,
        reason: 'unexpected_disconnect',
        mqttConnected: false,
        sensorOk: false,
        details: {},
        timestamp: Date.now(),
      };
    }

    const status = payload as Record<string, unknown>;
    const statusText = this.asNonEmptyString(status.status);
    const timestamp = this.asTimestampMs(status.timestamp) ?? Date.now();
    const alive = this.asBoolean(status.alive) ?? (statusText === 'online');

    return {
      ...status,
      status: statusText ?? (alive ? 'online' : 'offline'),
      alive,
      reason: this.asNonEmptyString(status.reason) ?? 'heartbeat',
      mqttConnected: this.asBoolean(status.mqttConnected) ?? false,
      sensorOk: this.asBoolean(status.sensorOk) ?? true,
      pumpState: this.asNonEmptyString(status.pumpState),
      pumpMode: this.asNonEmptyString(status.pumpMode),
      details: this.asRecord(status.details),
      timestamp,
    };
  }

  private normalizeSeverity(input: unknown): AlertPayload['severity'] {
    if (input === 'info' || input === 'warning' || input === 'error' || input === 'critical') {
      return input;
    }

    return 'warning';
  }

  private asNonEmptyString(value: unknown): string | undefined {
    if (typeof value !== 'string') {
      return undefined;
    }

    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : undefined;
  }

  private asNumber(value: unknown): number | undefined {
    return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
  }

  private asBoolean(value: unknown): boolean | undefined {
    if (typeof value === 'boolean') {
      return value;
    }

    if (typeof value === 'string') {
      const normalized = value.trim().toLowerCase();

      if (normalized === 'true') return true;
      if (normalized === 'false') return false;
    }

    if (typeof value === 'number') {
      if (value === 1) return true;
      if (value === 0) return false;
    }

    return undefined;
  }

  private asTimestampMs(value: unknown): number | undefined {
    const numeric = this.asNumber(value);

    if (!numeric) {
      return undefined;
    }

    // Si llega en segundos (10 dígitos aprox), convertir a milisegundos.
    if (numeric > 0 && numeric < 100000000000) {
      return numeric * 1000;
    }

    return numeric;
  }

  private asRecord(value: unknown): Record<string, unknown> {
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      return value as Record<string, unknown>;
    }

    return {};
  }

  private normalizeScheduleList(payload: unknown): { schedules: Schedule[] } {
    if (
      payload &&
      typeof payload === 'object' &&
      Array.isArray((payload as { schedules?: Schedule[] }).schedules)
    ) {
      return { schedules: (payload as { schedules: Schedule[] }).schedules };
    }

    if (Array.isArray(payload)) {
      return { schedules: payload as Schedule[] };
    }

    return { schedules: [] };
  }

  onTankLevel(listener: TankLevelListener) {
    this.tankLevelListeners.add(listener);
    return () => this.tankLevelListeners.delete(listener);
  }

  onPumpStatus(listener: PumpStatusListener) {
    this.pumpStatusListeners.add(listener);
    return () => this.pumpStatusListeners.delete(listener);
  }

  onScheduleList(listener: ScheduleListListener) {
    this.scheduleListListeners.add(listener);
    return () => this.scheduleListListeners.delete(listener);
  }

  onAlert(listener: AlertListener) {
    this.alertListeners.add(listener);
    return () => this.alertListeners.delete(listener);
  }

  onSystemStatus(listener: SystemStatusListener) {
    this.systemStatusListeners.add(listener);
    return () => this.systemStatusListeners.delete(listener);
  }

  onMessage(topic: string, callback: (payload: any) => void) {
    if (!this.callbacks.has(topic)) {
      this.callbacks.set(topic, new Set());
    }

    this.callbacks.get(topic)?.add(callback);

    return () => {
      const callbacks = this.callbacks.get(topic);
      callbacks?.delete(callback);

      if (callbacks && callbacks.size === 0) {
        this.callbacks.delete(topic);
      }
    };
  }

  publish(topic: string, payload: any) {
    if (!this.isConnected) {
      console.warn('[MQTT] Intento de publicar sin conexión');
      return;
    }
    
    // Publicar usando los argumentos correctos: topic, payload, qos, retained
    this.client.send(topic, JSON.stringify(payload), 1, false);
  }

  publishPumpControl(payload: {
    state: 'on' | 'off';
    mode: 'manual' | 'auto';
  }) {
    const finalPayload = {
      ...payload,
      timestamp: Date.now(),
    };

    this.publish(MQTT_ENDPOINTS.PUMP_CONTROL, finalPayload);
  }
}

export const mqttService = new MQTTService();