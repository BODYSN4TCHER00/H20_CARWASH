import { useEffect, useState, useCallback } from 'react';
import { mqttService } from '../services/mqttService';
import { PumpStatusPayload } from '../types/mqtt';

const initial: PumpStatusPayload = {
  state: 'off',
  mode: 'manual',
  timestamp: 0,
};

export function usePumpControl() {
  const [pump, setPump] = useState<PumpStatusPayload>(initial);

  useEffect(() => {
    mqttService.connect().catch(() => {});

    const unsubscribe = mqttService.onPumpStatus((payload) => {
      setPump(payload);
    });

    return () => {
      if (typeof unsubscribe === 'function') {
        unsubscribe();
      }
    };
  }, []);

  const togglePump = useCallback(() => {
    if (pump.mode !== 'manual') {
      return;
    }

    mqttService.publishPumpControl({
      state: pump.state === 'on' ? 'off' : 'on',
      mode: 'manual',
    });
  }, [pump.mode, pump.state]);

  const setMode = useCallback(
    (mode: 'manual' | 'auto') => {
      if (pump.mode === mode) return;

      mqttService.publishPumpControl({
        state: pump.state,
        mode,
      });
    },
    [pump.mode, pump.state],
  );

  return { pump, togglePump, setMode };
}