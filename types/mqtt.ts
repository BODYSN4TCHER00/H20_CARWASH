export interface MQTTEndpoint {
  topic: string;
  method: 'publish' | 'subscribe';
  description: string;
  payload?: any;
}

export const MQTT_ENDPOINTS = {
  TANK_LEVEL: 'h2owashmqtt/tank/level',
  TANK_STATUS: 'h2owashmqtt/tank/status',
  SYSTEM_STATUS: 'h2owashmqtt/system/status',
  PUMP_CONTROL: 'h2owashmqtt/pump/control',
  PUMP_STATUS: 'h2owashmqtt/pump/status',
  ALERTS_TRIGGER: 'h2owashmqtt/alerts/trigger',
  SCHEDULE_SET: 'h2owashmqtt/schedule/set',
  SCHEDULE_LIST: 'h2owashmqtt/schedule/list',
  HISTORY_REQUEST: 'h2owashmqtt/history/request',
  HISTORY_DATA: 'h2owashmqtt/history/data',
} as const;

export type TankLevelPayload = {
  percentage: number;
  timestamp: number;
};
export type PumpStatusPayload = {
  state: 'on' | 'off';
  mode: 'manual' | 'auto' | 'scheduled';
  uptime?: number;
  lastActivation?: number;
  cause?: string;
  timestamp: number;
};

export type PumpControlPayload = {
  state: 'on' | 'off';
  mode: 'manual' | 'auto';
  timestamp: number;
};

export type TankStatusPayload = {
  level: number;
  liters: number;
  capacity: number;
  timestamp: number;
};

export type SystemStatusPayload = {
  status?: 'online' | 'offline' | string;
  alive?: boolean;
  reason?:
    | 'heartbeat'
    | 'mqtt_connected'
    | 'sensor_offline'
    | 'sensor_recovered'
    | 'manual_shutdown'
    | 'unexpected_disconnect'
    | string;
  mqttConnected?: boolean;
  sensorOk?: boolean;
  pumpState?: 'on' | 'off' | string;
  pumpMode?: 'manual' | 'auto' | 'scheduled' | string;
  details?: Record<string, unknown>;
  timestamp?: number;
};

export type AlertPayload = {
  error?: string;
  code?: string;
  severity?: 'info' | 'warning' | 'error' | 'critical';
  title?: string;
  userMessage?: string;
  hint?: string;
  type?: string;
  message?: string;
  details?: Record<string, unknown>;
  cause?: string;
  level?: number;
  threshold?: number;
  timestamp?: number;
};

export type Schedule = {
  id: string;
  hour: string;
  enabled: boolean;
};

export interface HistoryChartData {
  time: string;
  value: number;
  dayLabel?: string;
}

export type HistoryDataPayload = {
  history?: HistoryChartData[];
  points?: HistoryChartData[];
  data?: HistoryChartData[];
  period?: 'today' | 'week' | 'month';
  startTime?: number;
  intervalSeconds?: number;
  values?: number[];
  stats: {
    average: number;
    min: number;
    max: number;
    alerts: number;
  };
  timestamp: number;
};