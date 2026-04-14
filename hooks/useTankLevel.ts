import { useEffect, useState } from 'react';
import { mqttService } from '../services/mqttService';

export function useTankLevel() {
  const [percentage, setPercentage] = useState<number | null>(null);

  useEffect(() => {
    mqttService.connect().catch(() => {});

    const unsubscribe = mqttService.onTankLevel((payload) => {
      setPercentage(payload.percentage);
    });

    return () => {
      unsubscribe();
    };
  }, []);

  return { percentage };
}