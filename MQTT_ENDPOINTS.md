# H2O Autolavado - Documentación de Endpoints MQTT

Esta documentación describe todos los topics MQTT utilizados en la aplicación de control de cisterna H2O Autolavado.

## Nomenclatura

Todos los topics siguen la estructura: `h2owashmqtt/{categoria}/{accion}`

## Topics

### 1. Nivel de Cisterna

#### `h2owashmqtt/tank/level`
- **Tipo**: Subscribe (Recibir)
- **Descripción**: Recibe actualizaciones en tiempo real del nivel de agua en la cisterna
- **Formato del Payload**:
```json
{
  "percentage": 72,
  "timestamp": 1708627200000
}
```
- **Campos**:
  - `percentage` (number): Porcentaje de llenado de la cisterna (0-100)
  - `timestamp` (number): Marca de tiempo Unix en milisegundos

#### `h2owashmqtt/tank/status`
- **Tipo**: Subscribe (Recibir)
- **Descripción**: Información general del estado de la cisterna
- **Formato del Payload**:
```json
{
  "level": 72,
  "capacity": 1000,
  "liters": 720,
  "temperature": 22.5,
  "timestamp": 1708627200000
}
```
- **Campos**:
  - `level` (number): Nivel en porcentaje
  - `capacity` (number): Capacidad total en litros
  - `liters` (number): Litros actuales
  - `temperature` (number): Temperatura del agua en °C
  - `timestamp` (number): Marca de tiempo Unix

---

### 2. Control de Bomba

#### `h2owashmqtt/pump/control`
- **Tipo**: Publish (Enviar)
- **Descripción**: Envía comandos para controlar el encendido/apagado de la bomba
- **Formato del Payload**:
```json
{
  "state": "on",
  "mode": "manual",
  "timestamp": 1708627200000
}
```
- **Campos**:
  - `state` (string): Estado de la bomba - `"on"` o `"off"`
  - `mode` (string): Modo de operación - `"manual"` o `"auto"`
  - `timestamp` (number): Marca de tiempo Unix

#### `h2owashmqtt/pump/status`
- **Tipo**: Subscribe (Recibir)
- **Descripción**: Recibe el estado actual de la bomba
- **Formato del Payload**:
```json
{
  "state": "on",
  "mode": "auto",
  "uptime": 3600,
  "lastActivation": 1708623600000,
  "timestamp": 1708627200000
}
```
- **Campos**:
  - `state` (string): Estado actual - `"on"` o `"off"`
  - `mode` (string): Modo actual - `"manual"` o `"auto"`
  - `uptime` (number): Tiempo de funcionamiento en segundos
  - `lastActivation` (number): Última activación en timestamp Unix
  - `timestamp` (number): Marca de tiempo Unix

---

### 3. Alertas

#### `h2owashmqtt/system/status`
- **Tipo**: Subscribe (Recibir)
- **Descripción**: Estado de vida del backend (heartbeat, conexión MQTT y salud de sensor)
- **Retain**: `true` (la app recibe el último estado al suscribirse)
- **Formato del Payload**:
```json
{
  "status": "online",
  "alive": true,
  "reason": "heartbeat",
  "mqttConnected": true,
  "sensorOk": true,
  "pumpState": "off",
  "pumpMode": "auto",
  "details": {
    "heartbeatIntervalSeconds": 15
  },
  "timestamp": 1708627200000
}
```
- **Campos**:
  - `status` (string): Estado general (`online` | `offline`)
  - `alive` (boolean): Indica si el backend reporta vida
  - `reason` (string): Motivo del estado (`heartbeat`, `mqtt_connected`, `sensor_offline`, `sensor_recovered`, `manual_shutdown`, `unexpected_disconnect`)
  - `mqttConnected` (boolean): Estado de conexión MQTT del backend
  - `sensorOk` (boolean): Salud del sensor de nivel
  - `pumpState` (string): Estado actual de bomba (`on` | `off`)
  - `pumpMode` (string): Modo actual de bomba (`manual` | `auto` | `scheduled`)
  - `details` (object): Metadatos de diagnóstico
  - `timestamp` (number): Marca de tiempo Unix

---

### 4. Alertas

#### `h2owashmqtt/alerts/trigger`
- **Tipo**: Subscribe (Recibir)
- **Descripción**: Recibe notificaciones de errores y condiciones críticas publicadas por el Core
- **Formato del Payload**:
```json
{
  "error": "SENSOR_OFFLINE",
  "code": "SENSOR_OFFLINE",
  "severity": "critical",
  "title": "Sensor fuera de servicio",
  "userMessage": "No se puede leer el nivel de agua en este momento.",
  "hint": "Revisa cableado, alimentación y posición del sensor.",
  "message": "Fallo de lectura del sensor",
  "details": {
    "distance_cm": -1,
    "corrected_distance_cm": -1
  },
  "timestamp": 1708627200000
}
```
- **Campos**:
  - `error` (string): Código legacy para compatibilidad
  - `code` (string): Código canónico de alerta reportado por el Core
  - `severity` (string): Severidad de la alerta (`info` | `warning` | `error` | `critical`)
  - `title` (string): Título corto para tarjetas/toasts
  - `userMessage` (string): Mensaje principal para el usuario final
  - `hint` (string): Recomendación de acción para el operador
  - `message` (string): Mensaje técnico/operativo
  - `details` (object): Metadatos variables según el tipo de alerta
  - `timestamp` (number): Marca de tiempo Unix

---

### 5. Programación de Horarios

#### `h2owashmqtt/schedule/set`
- **Tipo**: Publish (Enviar)
- **Descripción**: Crea o actualiza un horario programado
- **Formato del Payload**:
```json
{
  "schedule": {
    "id": "schedule_001",
    "hour": "08:30",
    "enabled": true
  },
  "action": "add",
  "timestamp": 1708627200000
}
```
- **Campos**:
  - `schedule` (object): Objeto con datos del horario
    - `id` (string): Identificador único del horario
    - `hour` (string): Hora en formato HH:MM (24 horas)
    - `enabled` (boolean): Si el horario está activo
  - `action` (string): Acción a realizar - `"add"` o `"update"`
  - `timestamp` (number): Marca de tiempo Unix

#### `h2owashmqtt/schedule/list`
- **Tipo**: Subscribe (Recibir)
- **Descripción**: Lista retenida con la programación actual almacenada en el Core
- **Formato del Payload**:
```json
{
  "schedules": [
    {
      "id": "schedule_001",
      "hour": "06:00",
      "enabled": true
    },
    {
      "id": "schedule_002",
      "hour": "14:00",
      "enabled": true
    }
  ],
  "timestamp": 1708627200000
}
```
- **Campos**:
  - `schedules` (array): Lista de horarios programados
  - `timestamp` (number): Marca de tiempo Unix

---

### 6. Historial

#### `h2owashmqtt/history/request`
- **Tipo**: Publish (Enviar)
- **Descripción**: Solicita datos históricos del nivel de cisterna
- **Formato del Payload**:
```json
{
  "period": "today",
  "timestamp": 1708627200000
}
```
- **Campos**:
  - `period` (string): Período solicitado - `"today"`, `"week"`, `"month"`
  - `timestamp` (number): Marca de tiempo Unix

#### `h2owashmqtt/history/data`
- **Tipo**: Subscribe (Recibir)
- **Descripción**: Recibe datos históricos del nivel de cisterna
- **Formato del Payload**:
```json
{
  "history": [
    { "time": "06:00", "value": 45 },
    { "time": "08:00", "value": 52 },
    { "time": "10:00", "value": 68 }
  ],
  "stats": {
    "average": 60,
    "min": 45,
    "max": 75,
    "alerts": 2
  },
  "timestamp": 1708627200000
}
```
- **Campos**:
  - `history` (array): Lista de puntos de datos históricos
    - `time` (string): Hora en formato HH:MM
    - `value` (number): Nivel en porcentaje
  - `stats` (object): Estadísticas del período
    - `average` (number): Promedio del nivel
    - `min` (number): Nivel mínimo
    - `max` (number): Nivel máximo
    - `alerts` (number): Número de alertas disparadas
  - `timestamp` (number): Marca de tiempo Unix

---

## Configuración MQTT

### Broker
- **Host**: `446ef9a848724a01a6ba898ac69af0df.s1.eu.hivemq.cloud`
- **Puerto WebSockets Seguro**: `8884`
- **Protocolo**: `wss://`
- **Path**: `/mqtt`
- **TLS/SSL**: obligatorio

### Autenticación
```json
{
  "username": "raspih2owashcar",
  "password": "Mvx11j@20",
  "clientId": "h2owash_app_[UNIQUE_ID]"
}
```

### Quality of Service (QoS)
- **Nivel recomendado**: QoS 1 (At least once)
- **Nivel crítico** (control de bomba): QoS 2 (Exactly once)

### Retain Flag
- Topics de estado (`/status`, `/level`): `retain: true`
- Topics de comandos (`/control`, `/set`): `retain: false`

---

## Ejemplo de Implementación

```typescript
import mqtt from 'mqtt';
import { MQTT_ENDPOINTS } from './types/mqtt';

const client = mqtt.connect('mqtt://[TU_BROKER]:1883', {
  username: '[TU_USUARIO]',
  password: '[TU_PASSWORD]',
  clientId: 'h2owash_app_' + Math.random().toString(16).substr(2, 8),
});

client.on('connect', () => {
  console.log('Conectado a MQTT');

  client.subscribe(MQTT_ENDPOINTS.TANK_LEVEL);
  client.subscribe(MQTT_ENDPOINTS.PUMP_STATUS);
  client.subscribe(MQTT_ENDPOINTS.HISTORY_DATA);
});

client.on('message', (topic, message) => {
  const payload = JSON.parse(message.toString());

  switch(topic) {
    case MQTT_ENDPOINTS.TANK_LEVEL:
      console.log('Nivel de cisterna:', payload.percentage + '%');
      break;
    case MQTT_ENDPOINTS.PUMP_STATUS:
      console.log('Estado de bomba:', payload.state);
      break;
    case MQTT_ENDPOINTS.HISTORY_DATA:
      console.log('Datos históricos recibidos');
      break;
  }
});

function controlPump(state: 'on' | 'off', mode: 'manual' | 'auto') {
  client.publish(
    MQTT_ENDPOINTS.PUMP_CONTROL,
    JSON.stringify({
      state,
      mode,
      timestamp: Date.now(),
    }),
    { qos: 2 }
  );
}
```

---

## Notas Importantes

1. **Timestamps**: Todos los timestamps están en formato Unix (milisegundos desde epoch)
2. **Encoding**: Todos los payloads deben estar en formato UTF-8
3. **Formato**: Todos los payloads son JSON válidos
4. **Errores**: Implementar manejo de errores y reconexión automática
5. **Seguridad**: Usar TLS/SSL en producción (puerto 8883)
6. **Rate Limiting**: Evitar publicar más de 10 mensajes/segundo

---

## Testing

Para probar los endpoints MQTT, puedes usar herramientas como:
- **MQTT Explorer**: Cliente GUI para Windows/Mac/Linux
- **mosquitto_pub/sub**: Cliente de línea de comandos
- **MQTT.fx**: Cliente GUI completo

Ejemplo con mosquitto:
```bash
mosquitto_sub -h [BROKER] -t "h2owashmqtt/#" -v

mosquitto_pub -h [BROKER] -t "h2owashmqtt/pump/control" -m '{"state":"on","mode":"manual","timestamp":1708627200000}'
```
