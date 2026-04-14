import { View, Text, StyleSheet, ScrollView, RefreshControl, ActivityIndicator, TouchableOpacity } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { TrendingUp, TrendingDown, AlertCircle, WifiOff } from 'lucide-react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from '@react-navigation/native';
import LineChart from '@/components/LineChart';
import { useAdvancedHistoryData } from '@/hooks/useAdvancedHistoryData';
import React, { useCallback, useEffect, useState } from 'react';

const periodLabels = {
  today: 'Hoy',
  week: 'Semana',
  month: 'Mes',
};

const CRITICAL_EVENTS_STORAGE_KEY = 'h2owash-critical-alert-events';
const MAX_EVENTS_TO_SHOW = 5;

type StoredCriticalEvent = {
  code?: string;
  severity?: 'info' | 'warning' | 'error' | 'critical';
  title?: string;
  userMessage?: string;
  hint?: string;
  timestamp?: number;
};

export default function HistorialScreen() {
  const [criticalEvents, setCriticalEvents] = useState<StoredCriticalEvent[]>([]);

  const {
    historyData,
    dailyStats,
    isLoading,
    isRefreshing,
    error,
    handleRefresh,
    period,
    changePeriod,
  } = useAdvancedHistoryData();

  const loadCriticalEvents = useCallback(async () => {
    try {
      const raw = await AsyncStorage.getItem(CRITICAL_EVENTS_STORAGE_KEY);
      if (!raw) {
        setCriticalEvents([]);
        return;
      }

      const parsed = JSON.parse(raw);
      setCriticalEvents(Array.isArray(parsed) ? (parsed as StoredCriticalEvent[]).slice(0, MAX_EVENTS_TO_SHOW) : []);
    } catch {
      setCriticalEvents([]);
    }
  }, []);

  useEffect(() => {
    loadCriticalEvents().catch(() => {});
  }, [loadCriticalEvents]);

  useFocusEffect(
    useCallback(() => {
      loadCriticalEvents().catch(() => {});
    }, [loadCriticalEvents]),
  );

  const onRefreshAll = useCallback(() => {
    handleRefresh();
    loadCriticalEvents().catch(() => {});
  }, [handleRefresh, loadCriticalEvents]);

  const renderContent = () => {
    if (isLoading && !isRefreshing) {
      return (
        <View style={styles.centeredContent}>
          <ActivityIndicator size="large" color="#0EA5E9" />
          <Text style={styles.infoText}>Cargando historial...</Text>
        </View>
      );
    }

    if (error) {
      return (
        <View style={styles.centeredContent}>
          <WifiOff size={48} color="#EF4444" />
          <Text style={styles.errorText}>Error al cargar los datos</Text>
          <Text style={styles.infoText}>{error}</Text>
          <View style={styles.refreshHint}>
            <TrendingDown size={16} color="#94A3B8" />
            <Text style={styles.refreshHintText}>Desliza hacia abajo para recargar</Text>
          </View>
        </View>
      );
    }

    if (historyData.length === 0 && !isLoading) {
      return (
        <View style={styles.centeredContent}>
          <Text style={styles.infoText}>No hay datos de historial para mostrar.</Text>
          <View style={styles.refreshHint}>
            <TrendingDown size={16} color="#94A3B8" />
            <Text style={styles.refreshHintText}>Desliza hacia abajo para recargar</Text>
          </View>
        </View>
      );
    }

    return (
      <>
        <View style={styles.chartCard}>
          <Text style={styles.chartTitle}>Historial - {periodLabels[period]}</Text>
          <LineChart data={historyData} minThreshold={20} maxThreshold={80} period={period} />
          {historyData.length === 1 && (
            <Text style={styles.singlePointNote}>
              Se necesita más historial para dibujar una tendencia.
            </Text>
          )}
        </View>

        {dailyStats && (
          <View style={styles.statsContainer}>
            <Text style={styles.sectionTitle}>Resumen - {periodLabels[period]}</Text>
            <View style={styles.statsGrid}>
              <View style={[styles.statCard, styles.statCardPrimary]}>
                <TrendingUp size={24} color="#10B981" strokeWidth={2} />
                <Text style={styles.statValue}>{dailyStats.average.toFixed(1)}%</Text>
                <Text style={styles.statLabel}>Promedio</Text>
              </View>

              <View style={[styles.statCard, styles.statCardSuccess]}>
                <TrendingUp size={24} color="#0EA5E9" strokeWidth={2} />
                <Text style={styles.statValue}>{dailyStats.max.toFixed(1)}%</Text>
                <Text style={styles.statLabel}>Máximo</Text>
              </View>

              <View style={[styles.statCard, styles.statCardWarning]}>
                <TrendingDown size={24} color="#F59E0B" strokeWidth={2} />
                <Text style={styles.statValue}>{dailyStats.min.toFixed(1)}%</Text>
                <Text style={styles.statLabel}>Mínimo</Text>
              </View>

              <View style={[styles.statCard, styles.statCardDanger]}>
                <AlertCircle size={24} color="#EF4444" strokeWidth={2} />
                <Text style={styles.statValue}>{dailyStats.alerts}</Text>
                <Text style={styles.statLabel}>Alertas</Text>
              </View>
            </View>
          </View>
        )}
      </>
    );
  };

  const renderCriticalEvents = () => {
    return (
      <View style={styles.recentEventsContainer}>
        <Text style={styles.sectionTitle}>Eventos críticos recientes</Text>
        {criticalEvents.length === 0 ? (
          <Text style={styles.emptyEventsText}>No hay eventos críticos guardados.</Text>
        ) : (
          criticalEvents.map((event, index) => {
            const eventCode = event.code ?? 'UNKNOWN_EVENT';
            const eventTitle = event.title ?? eventCode;
            const eventMessage = event.userMessage ?? 'Evento crítico registrado.';
            const eventTime = event.timestamp
              ? new Date(event.timestamp).toLocaleString('es-MX')
              : 'Sin fecha';

            return (
              <View key={`${eventCode}-${event.timestamp ?? index}-${index}`} style={styles.eventCard}>
                <Text style={styles.eventTitle}>{eventTitle}</Text>
                <Text style={styles.eventCode}>Código: {eventCode}</Text>
                <Text style={styles.eventMessage}>{eventMessage}</Text>
                {event.hint && <Text style={styles.eventHint}>Sugerencia: {event.hint}</Text>}
                <Text style={styles.eventTime}>{eventTime}</Text>
              </View>
            );
          })
        )}
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <LinearGradient colors={['#F0F9FF', '#FFFFFF']} style={styles.gradient}>
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={onRefreshAll}
              colors={['#0EA5E9']}
              tintColor={'#0EA5E9'}
            />
          }>
          <View style={styles.header}>
            <Text style={styles.title}>H2O AUTOLAVADO</Text>
            <Text style={styles.subtitle}>Historial de Niveles</Text>
          </View>

          <View style={styles.periodSelector}>
            {(['today', 'week', 'month'] as const).map((p) => (
              <TouchableOpacity
                key={p}
                style={[
                  styles.periodButton,
                  period === p && styles.periodButtonActive,
                ]}
                onPress={() => changePeriod(p)}>
                <Text
                  style={[
                    styles.periodButtonText,
                    period === p && styles.periodButtonTextActive,
                  ]}>
                  {periodLabels[p]}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {renderContent()}
          {renderCriticalEvents()}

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
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 40,
  },
  header: {
    alignItems: 'center',
    marginTop: 40,
    marginBottom: 20,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: '#0EA5E9',
    letterSpacing: 1,
  },
  subtitle: {
    fontSize: 14,
    color: '#64748B',
    marginTop: 4,
  },
  periodSelector: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    backgroundColor: '#E0F2FF',
    borderRadius: 12,
    padding: 4,
    marginBottom: 20,
  },
  periodButton: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 8,
  },
  periodButtonActive: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  periodButtonText: {
    textAlign: 'center',
    fontSize: 14,
    fontWeight: '600',
    color: '#0EA5E9',
  },
  periodButtonTextActive: {
    color: '#0C4A6E',
  },
  chartCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
    marginBottom: 20,
  },
  chartTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#0F172A',
    marginBottom: 16,
  },
  singlePointNote: {
    fontSize: 12,
    color: '#64748B',
    textAlign: 'center',
    marginTop: 12,
  },
  statsContainer: {
    marginBottom: 20,
  },
  recentEventsContainer: {
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 16,
  },
  emptyEventsText: {
    fontSize: 14,
    color: '#64748B',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 14,
  },
  eventCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    borderLeftWidth: 4,
    borderLeftColor: '#EF4444',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  eventTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
  },
  eventCode: {
    fontSize: 12,
    color: '#475569',
    marginTop: 2,
    fontWeight: '600',
  },
  eventMessage: {
    fontSize: 14,
    color: '#334155',
    marginTop: 8,
  },
  eventHint: {
    fontSize: 13,
    color: '#0C4A6E',
    marginTop: 6,
  },
  eventTime: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 8,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  statCard: {
    flex: 1,
    minWidth: '45%',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  statCardPrimary: {
    borderLeftWidth: 4,
    borderLeftColor: '#10B981',
  },
  statCardSuccess: {
    borderLeftWidth: 4,
    borderLeftColor: '#0EA5E9',
  },
  statCardWarning: {
    borderLeftWidth: 4,
    borderLeftColor: '#F59E0B',
  },
  statCardDanger: {
    borderLeftWidth: 4,
    borderLeftColor: '#EF4444',
  },
  statValue: {
    fontSize: 28,
    fontWeight: '700',
    color: '#0F172A',
    marginVertical: 8,
  },
  statLabel: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '500',
  },
  footer: {
    alignItems: 'center',
    paddingVertical: 16,
  },
  footerText: {
    fontSize: 12,
    color: '#94A3B8',
  },
  centeredContent: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 50,
    minHeight: 200,
  },
  infoText: {
    fontSize: 16,
    color: '#64748B',
    marginTop: 16,
    textAlign: 'center',
  },
  errorText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#EF4444',
    marginTop: 16,
  },
  refreshHint: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 20,
    opacity: 0.7,
  },
  refreshHintText: {
    marginLeft: 8,
    fontSize: 14,
    color: '#64748B',
  },
});