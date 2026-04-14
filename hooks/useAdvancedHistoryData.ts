import { useState, useEffect, useCallback, useRef } from 'react';
import { MQTT_ENDPOINTS, HistoryDataPayload, HistoryChartData } from '@/types/mqtt';
import { mqttService } from '@/services/mqttService';

const REQUEST_TIMEOUT = 10000;

function formatUtcTime12h(date: Date): string {
  const formatted = date.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
    timeZone: 'UTC',
  });

  return formatted.replace('AM', 'am').replace('PM', 'pm');
}

function formatUtcDayLabel(date: Date): string {
  const day = date.toLocaleDateString('es-MX', {
    weekday: 'short',
    timeZone: 'UTC',
  });

  return day.replace('.', '').toLowerCase();
}

function normalizeHistoryPoints(payload: HistoryDataPayload): HistoryChartData[] {
  if (Array.isArray(payload.history)) {
    return payload.history;
  }

  if (Array.isArray(payload.points)) {
    return payload.points;
  }

  if (Array.isArray(payload.data)) {
    return payload.data;
  }

  if (payload.startTime && payload.intervalSeconds && Array.isArray(payload.values)) {
    return payload.values.map((value, index) => {
      const pointDate = new Date(payload.startTime! + index * payload.intervalSeconds! * 1000);

      return {
        time: formatUtcTime12h(pointDate),
        value,
        dayLabel: formatUtcDayLabel(pointDate),
      };
    });
  }

  return [];
}

export function useAdvancedHistoryData(
  initialPeriod: 'today' | 'week' | 'month' = 'today',
) {
  const [historyData, setHistoryData] = useState<HistoryChartData[]>([]);
  const [period, setPeriod] = useState(initialPeriod);
  const [dailyStats, setDailyStats] = useState<
    HistoryDataPayload['stats'] | null
  >(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const clearPendingTimeout = () => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  };
  const handleHistoryData = useCallback((data: HistoryDataPayload) => {
    clearPendingTimeout();
    
    try {
      const points = normalizeHistoryPoints(data);

      if (points.length > 0 || data.stats) {
        setHistoryData(points);
        setDailyStats(data.stats);
        setError(null);
      }
    } catch {
      setError('Error al procesar los datos del historial.');
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  const requestHistoryData = useCallback(
    (requestedPeriod: 'today' | 'week' | 'month') => {
      setError(null);
      clearPendingTimeout();

      mqttService.publish(MQTT_ENDPOINTS.HISTORY_REQUEST, {
        period: requestedPeriod,
        timestamp: Date.now(),
      });

      timeoutRef.current = setTimeout(() => {
        setError('El servidor no respondió a tiempo. Intenta de nuevo.');
        setIsLoading(false);
        setIsRefreshing(false);
      }, REQUEST_TIMEOUT);
    },
    [],
  );

  useEffect(() => {
    mqttService
      .connect()
      .catch(() => setError('Error de conexión con el broker.'));

    const unsubscribe = mqttService.onMessage(MQTT_ENDPOINTS.HISTORY_DATA, handleHistoryData);

    setIsLoading(true);
    requestHistoryData(period);

    return () => {
      clearPendingTimeout();
      unsubscribe();
    };
  }, [handleHistoryData, requestHistoryData, period]);

  const handleRefresh = useCallback(() => {
    setIsRefreshing(true);
    requestHistoryData(period);
  }, [requestHistoryData, period]);

  const changePeriod = (newPeriod: 'today' | 'week' | 'month') => {
    setIsLoading(true);
    setHistoryData([]);
    setPeriod(newPeriod);
  };

  return {
    historyData,
    dailyStats,
    isLoading,
    isRefreshing,
    error,
    handleRefresh,
    period,
    changePeriod,
  };
}
