import { useState, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, ScrollView, Alert, TouchableOpacity } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import TankVisualizer from '@/components/TankVisualizer';
import PumpControl from '@/components/PumpControl';
import { AlertPayload, SystemStatusPayload } from '@/types/mqtt';
import React from 'react';
import { usePumpControl } from '@/hooks/usePumpControl';
import { mqttService } from '@/services/mqttService';

const severityLabels = {
  info: 'Info',
  warning: 'Advertencia',
  error: 'Error',
  critical: 'Crítica',
} as const;

const HEARTBEAT_TIMEOUT_MS = 40000;
const TOAST_DURATION_MS = 3500;

const reasonLabels: Record<string, string> = {
  heartbeat: 'Servidor activo',
  mqtt_connected: 'Servidor reconectado',
  sensor_offline: 'Falla de sensor',
  sensor_recovered: 'Sensor recuperado',
  manual_shutdown: 'Servidor apagado',
  unexpected_disconnect: 'Servidor desconectado',
};

const severityBannerColors = {
  critical: '#B91C1C',
  error: '#DC2626',
  warning: '#CA8A04',
  info: '#0369A1',
} as const;

type BannerAlert = {
  code: string;
  severity: 'info' | 'warning' | 'error' | 'critical';
  title: string;
  userMessage: string;
  hint?: string;
  timestamp: number;
  persistent?: boolean;
  showAutoModeAction?: boolean;
};

export default function HomeScreen() {
  const [currentDate, setCurrentDate] = useState('');
  const [systemStatus, setSystemStatus] = useState<SystemStatusPayload | null>(null);
  const [clockMs, setClockMs] = useState(Date.now());
  const [activeBanner, setActiveBanner] = useState<BannerAlert | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const { pump, togglePump, setMode } = usePumpControl();
  const lastAlertKey = useRef<string | null>(null);
  const toastTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const updateDate = () => {
      const now = new Date();
      const options: Intl.DateTimeFormatOptions = {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
      };
      const formattedDate = new Intl.DateTimeFormat('es-ES', options).format(
        now,
      );
      setCurrentDate(
        formattedDate.charAt(0).toUpperCase() + formattedDate.slice(1),
      );
    };

    updateDate();
    const timer = setInterval(updateDate, 1000 * 60); // Actualizar cada minuto

    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const timer = setInterval(() => {
      setClockMs(Date.now());
    }, 5000);

    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    mqttService.connect().catch(() => {});

    const unsubscribe = mqttService.onSystemStatus((payload) => {
      setSystemStatus(payload);
    });

    return () => {
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimeoutRef.current) {
        clearTimeout(toastTimeoutRef.current);
        toastTimeoutRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    mqttService.connect().catch(() => {});

    const unsubscribe = mqttService.onAlert((payload: AlertPayload) => {
      const alertCode = payload.code ?? payload.error ?? payload.type ?? 'UNKNOWN_ALERT';
      const timestamp = payload.timestamp ?? Date.now();
      const alertKey = `${timestamp}-${alertCode}`;

      if (lastAlertKey.current === alertKey) {
        return;
      }

      lastAlertKey.current = alertKey;

      const severity = payload.severity ?? 'warning';
      const severityText = severityLabels[severity] ?? 'Advertencia';
      const alertTitle = payload.title ?? alertCode;
      const title = `${severityText}: ${alertTitle}`;
      const userMessage = payload.userMessage ?? payload.message ?? 'Se recibió una alerta desde el Core.';
      const hint = payload.hint;
      const dateText = new Date(timestamp).toLocaleString('es-MX');
      const diagnosticCode = `Código: ${alertCode}`;
      const detailMessage = hint ? `${userMessage}\n\nSugerencia: ${hint}` : userMessage;

      const bannerAlert: BannerAlert = {
        code: alertCode,
        severity,
        title: alertTitle,
        userMessage,
        hint,
        timestamp,
      };

      if (alertCode === 'MANUAL_MODE_FORGOTTEN') {
        setActiveBanner({ ...bannerAlert, persistent: true, showAutoModeAction: true });
        return;
      }

      if (alertCode === 'MANUAL_MODE_CLEARED') {
        setActiveBanner(null);
        setToastMessage(payload.userMessage ?? 'Se restableció el modo automático.');
        if (toastTimeoutRef.current) {
          clearTimeout(toastTimeoutRef.current);
        }
        toastTimeoutRef.current = setTimeout(() => setToastMessage(null), TOAST_DURATION_MS);
        return;
      }

      if (alertCode === 'INVALID_PUMP_MODE' || alertCode === 'INVALID_SCHEDULE_PAYLOAD') {
        setActiveBanner({ ...bannerAlert, persistent: true });
        return;
      }

      if (alertCode === 'MAINTENANCE_REQUIRED') {
        setActiveBanner({ ...bannerAlert, persistent: true });

        Alert.alert(
          title,
          `${detailMessage}\n\n${diagnosticCode}\n${dateText}`,
          [{ text: 'OK' }],
        );
        return;
      }

      if (severity === 'critical') {
        setActiveBanner({ ...bannerAlert, persistent: true });
      } else if (severity === 'error' || severity === 'warning') {
        setActiveBanner({ ...bannerAlert, persistent: false });
      } else {
        setToastMessage(userMessage);
        if (toastTimeoutRef.current) {
          clearTimeout(toastTimeoutRef.current);
        }
        toastTimeoutRef.current = setTimeout(() => setToastMessage(null), TOAST_DURATION_MS);
      }

      if (severity === 'critical') {
        Alert.alert(
          title,
          `${detailMessage}\n\n${diagnosticCode}\n${dateText}`,
          [{ text: 'OK' }],
        );
      }
    });

    return () => {
      unsubscribe();
    };
  }, [setMode]);

  const lastHeartbeat = systemStatus?.timestamp ?? 0;
  const hasRecentHeartbeat = lastHeartbeat > 0 && clockMs - lastHeartbeat <= HEARTBEAT_TIMEOUT_MS;
  const isBackendOnline = Boolean(systemStatus?.alive) && systemStatus?.status !== 'offline' && hasRecentHeartbeat;
  const hasSensorFailure = isBackendOnline && systemStatus?.sensorOk === false;
  const statusLabel = !systemStatus
    ? 'Esperando estado...'
    : hasSensorFailure
      ? reasonLabels.sensor_offline
      : isBackendOnline
        ? (reasonLabels[systemStatus.reason ?? ''] ?? 'Servidor activo')
        : (reasonLabels[systemStatus.reason ?? ''] ?? 'Servidor desconectado');
  const statusDotColor = isBackendOnline && !hasSensorFailure ? '#22C55E' : '#EF4444';

  return (
    <View style={styles.container}>
      <LinearGradient
        colors={['#E0F2FE', '#FFFFFF']}
        style={styles.gradient}
      >
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.header}>
            <View>
              <Text style={styles.title}>H2O Autolavado</Text>
              <Text style={styles.subtitle}>Gestión de Recurso Hídrico</Text>
            </View>
            <View style={styles.headerFooter}>
              <View style={styles.statusContainer}>
                <View style={[styles.statusDot, { backgroundColor: statusDotColor }]} />
                <Text style={styles.statusText}>{statusLabel}</Text>
              </View>
              <Text style={styles.dateText}>{currentDate}</Text>
            </View>
          </View>

          {activeBanner && (
            <View
              style={[
                styles.alertBanner,
                { backgroundColor: severityBannerColors[activeBanner.severity] },
              ]}>
              <Text style={styles.alertBannerTitle}>{activeBanner.title}</Text>
              <Text style={styles.alertBannerMessage}>{activeBanner.userMessage}</Text>
              {activeBanner.hint && (
                <Text style={styles.alertBannerHint}>Sugerencia: {activeBanner.hint}</Text>
              )}

              <View style={styles.alertActionsRow}>
                {activeBanner.showAutoModeAction && (
                  <TouchableOpacity
                    style={styles.alertActionPrimary}
                    onPress={() => setMode('auto')}>
                    <Text style={styles.alertActionPrimaryText}>Volver a automático</Text>
                  </TouchableOpacity>
                )}

                {!activeBanner.persistent && (
                  <TouchableOpacity
                    style={styles.alertActionSecondary}
                    onPress={() => setActiveBanner(null)}>
                    <Text style={styles.alertActionSecondaryText}>Cerrar</Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          )}

          {toastMessage && (
            <View style={styles.infoToast}>
              <Text style={styles.infoToastText}>{toastMessage}</Text>
            </View>
          )}

          <View style={styles.mainCard}>
            <TankVisualizer />
          </View>

          <View style={styles.controlsContainer}>
            <PumpControl
              isActive={pump.state === 'on'}
              mode={pump.mode}
              uptime={pump.uptime}
              onToggle={togglePump}
              onModeChange={setMode}
            />
          </View>
          <View style={styles.footer}>
            <Text style={styles.footerText}>
               {new Date().toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit', hour12: true })}
            </Text>
          </View>
        </ScrollView>
      </LinearGradient>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  gradient: {
    flex: 1,
    padding: 20,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 40,
  },
  header: {
    backgroundColor: '#3B82F6',
    borderRadius: 24,
    padding: 24,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 5,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  subtitle: {
    fontSize: 16,
    color: '#E0F2FE',
    marginTop: 4,
  },
  headerFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 20,
    gap: 8,
  },
  dateText: {
    fontSize: 16,
    color: '#E0F2FE',
    fontWeight: '600',
    flexShrink: 1,
    textAlign: 'right',
  },
  statusContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderRadius: 20,
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 8,
  },
  statusText: {
    fontSize: 14,
    color: '#FFFFFF',
    fontWeight: '600',
    flexShrink: 1,
  },
  mainCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 24,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 5,
    marginBottom: 20,
  },
  alertBanner: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
    marginBottom: 16,
  },
  alertBannerTitle: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 15,
    marginBottom: 4,
  },
  alertBannerMessage: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '500',
  },
  alertBannerHint: {
    color: '#F8FAFC',
    fontSize: 14,
    marginTop: 6,
  },
  alertActionsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
  },
  alertActionPrimary: {
    backgroundColor: 'rgba(255,255,255,0.95)',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
  },
  alertActionPrimaryText: {
    color: '#0F172A',
    fontWeight: '700',
    fontSize: 13,
  },
  alertActionSecondary: {
    backgroundColor: 'rgba(15,23,42,0.25)',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
  },
  alertActionSecondaryText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
  infoToast: {
    backgroundColor: '#E0F2FE',
    borderColor: '#7DD3FC',
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 14,
    marginBottom: 14,
  },
  infoToastText: {
    color: '#0C4A6E',
    fontWeight: '600',
    fontSize: 13,
  },
  controlsContainer: {
    marginBottom: 20,
  },
  alertsContainer: {
    marginBottom: 20,
  },
  footer: {
    alignItems: 'center',
    paddingVertical: 16,
  },
  footerText: {
    fontSize: 12,
    color: '#94A3B8',
  },
});
