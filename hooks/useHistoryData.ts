import { useState, useEffect, useCallback } from 'react';
import { mqttService } from '@/services/mqttService'; 
import { MQTT_ENDPOINTS, HistoryDataPayload, HistoryChartData } from '@/types/mqtt';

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

export const useHistoryData = () => {
  const [historyData, setHistoryData] = useState<HistoryChartData[]>([]);
  const [dailyStats, setDailyStats] = useState<HistoryDataPayload['stats'] | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const requestHistoryData = useCallback((period: 'today' | 'week' | 'month' = 'today') => {
    setIsLoading(true);
    const payload = {
      period,
      timestamp: Date.now(),
    };
    mqttService.publish(MQTT_ENDPOINTS.HISTORY_REQUEST, payload);
  }, []);

  useEffect(() => {
    mqttService.connect().catch(console.error);

    const unsubscribe = mqttService.onMessage(MQTT_ENDPOINTS.HISTORY_DATA, (payload: HistoryDataPayload) => {
      try {
        if (payload?.stats) {
          setHistoryData(normalizeHistoryPoints(payload));
          setDailyStats(payload.stats);
          setIsLoading(false);
        }
      } catch (e) {
        console.error('[HistoryHook] Error procesando datos:', e);
        setIsLoading(false);
      }
    });

    requestHistoryData();

    return () => {
      unsubscribe();
    };
  }, [requestHistoryData]);

  return { historyData, dailyStats, requestHistoryData, isLoading };
};