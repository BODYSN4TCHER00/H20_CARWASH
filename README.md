# H2O Autolavado - Sistema de Control de Cisterna

Aplicación móvil React Native (Expo) para monitoreo y control en tiempo real del nivel de cisterna mediante protocolo MQTT.

## Características

### 🏠 Pantalla Principal (Inicio)
- Visualización en tiempo real del nivel de cisterna con animaciones fluidas
- Control manual/automático de bomba de agua
- Configuración de alertas personalizables (nivel óptimo y nivel bajo)
- Alertas automáticas cuando el nivel está por debajo del umbral configurado
- Interfaz moderna y responsive

### 📊 Historial
- Gráfico de líneas con el historial de niveles del día
- Estadísticas diarias:
  - Nivel promedio
  - Nivel máximo
  - Nivel mínimo
  - Número de alertas disparadas
- Visualización clara con colores diferenciados

### ⏰ Horarios
- Programación de horarios automáticos de lavado
- Agregar, editar y eliminar horarios
- Activar/desactivar horarios individualmente
- Validación de formato de hora (HH:MM)
- Interfaz intuitiva para gestión de horarios

## Tecnologías Utilizadas

- **React Native**: Framework principal
- **Expo SDK 54**: Plataforma de desarrollo
- **Expo Router**: Navegación basada en archivos
- **React Native Reanimated**: Animaciones de alto rendimiento
- **React Native Gesture Handler**: Manejo de gestos
- **React Native SVG**: Gráficos vectoriales
- **Expo Linear Gradient**: Gradientes suaves
- **TypeScript**: Tipado estático

## Estructura del Proyecto

```
├── app/
│   ├── (tabs)/
│   │   ├── _layout.tsx      # Configuración de tabs
│   │   ├── index.tsx         # Pantalla principal
│   │   ├── historial.tsx     # Pantalla de historial
│   │   └── horarios.tsx      # Pantalla de horarios
│   ├── _layout.tsx           # Layout raíz
│   └── +not-found.tsx        # Pantalla 404
├── components/
│   ├── TankVisualizer.tsx    # Visualizador de cisterna
│   ├── PumpControl.tsx       # Control de bomba
│   ├── AlertConfig.tsx       # Configuración de alertas
│   └── LineChart.tsx         # Gráfico de líneas
├── types/
│   └── mqtt.ts               # Tipos e interfaces MQTT
└── MQTT_ENDPOINTS.md         # Documentación de endpoints
```

## Integración MQTT

La aplicación está diseñada para comunicarse con un broker MQTT siguiendo la nomenclatura `h2owashmqtt/...`

### Topics Principales

**Recibir datos (Subscribe):**
- `h2owashmqtt/tank/level` - Nivel de cisterna
- `h2owashmqtt/tank/status` - Estado de cisterna retenido
- `h2owashmqtt/pump/status` - Estado de bomba
- `h2owashmqtt/alerts/trigger` - Alertas emitidas por el Core
- `h2owashmqtt/schedule/list` - Lista retenida de horarios
- `h2owashmqtt/history/data` - Datos históricos

**Enviar comandos (Publish):**
- `h2owashmqtt/pump/control` - Control de bomba
- `h2owashmqtt/schedule/set` - Programación de horarios

Para documentación completa de endpoints, ver [MQTT_ENDPOINTS.md](./MQTT_ENDPOINTS.md)

## Instalación

1. Instalar dependencias:
```bash
npm install
```

2. Iniciar en modo desarrollo:
```bash
npm run dev
```

3. Compilar para web:
```bash
npm run build:web
```

## Configuración MQTT

La app ya está configurada para conectar con HiveMQ Cloud usando WebSocket Secure:

```typescript
const brokerUrl = 'wss://446ef9a848724a01a6ba898ac69af0df.s1.eu.hivemq.cloud:8884/mqtt';
const username = 'raspih2owashcar';
const password = 'Mvx11j@20';
const options = {
  userName: username,
  password,
  useSSL: true,
  mqttVersion: 4,
};
```

Los estados retained del Core se reciben al conectar, por lo que la UI arranca con el último estado conocido de bomba, nivel y horarios sin esperar una nueva publicación.

## Simulación de Datos

La aplicación ya publica y consume mensajes MQTT reales mediante react-native-paho-mqtt.

Si necesitas cambiar el broker o las credenciales:

1. Edita la configuración en `services/mqttService.ts`
2. Verifica los tópicos en `types/mqtt.ts`
3. Revisa el contrato en `MQTT_ENDPOINTS.md`

## Características de Diseño

- **Colores profesionales**: Paleta basada en azul cielo y colores de alerta apropiados
- **Animaciones fluidas**: Transiciones suaves en nivel de cisterna y controles
- **Feedback visual**: Estados claros para todas las interacciones
- **Responsive**: Diseño adaptable a diferentes tamaños de pantalla
- **Accesibilidad**: Contraste adecuado y tamaños de fuente legibles

## Personalización

### Cambiar umbrales de alerta
Editar en `app/(tabs)/index.tsx`:
```typescript
const [optimalLevel, setOptimalLevel] = useState(70);
const [lowLevel, setLowLevel] = useState(20);
```

### Modificar capacidad de cisterna
Editar en `app/(tabs)/historial.tsx`:
```typescript
capacity: 1000, // litros
```

### Ajustar horarios predeterminados
Editar en `app/(tabs)/horarios.tsx`:
```typescript
const [schedules, setSchedules] = useState<Schedule[]>([
  { id: '1', hour: '06:00', enabled: true },
  { id: '2', hour: '14:00', enabled: true },
]);
```

## Estado de Desarrollo

✅ Interfaz completa funcional
✅ Componentes reutilizables
✅ Navegación por tabs
✅ Animaciones implementadas
✅ Documentación de endpoints MQTT
✅ Integración MQTT activa con HiveMQ Cloud por WSS/TLS
⚠️ Sin base de datos (diseño deliberado)

## Próximos Pasos

Para poner la aplicación en producción:

1. Validar en dispositivo físico la conexión externa por 4G/5G y Wi‑Fi fuera de la LAN
2. Confirmar con el Core si la eliminación de horarios usa `schedule/set` con acción `delete`
3. Probar recepción de alertas reales como `SENSOR_OFFLINE` y `NO_LEVEL_RISE`
4. Despliegue en App Store / Google Play

## Licencia

Proyecto privado - H2O Autolavado

## Soporte

Para consultas sobre endpoints MQTT y payloads, revisar [MQTT_ENDPOINTS.md](./MQTT_ENDPOINTS.md)
