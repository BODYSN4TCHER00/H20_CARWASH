import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Power } from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { useAnimatedStyle, withSpring } from 'react-native-reanimated';
import React from 'react';

interface PumpControlProps {
  isActive: boolean;
  onToggle: () => void;
  mode: 'manual' | 'auto' | 'scheduled';
  uptime?: number;
  onModeChange: (mode: 'manual' | 'auto') => void;
}

export default function PumpControl({
  isActive,
  onToggle,
  mode,
  uptime = 0,
  onModeChange,
}: PumpControlProps) {
  const disabled = mode !== 'manual';
  
  const minutes = Math.floor(uptime / 60);
  const seconds = uptime % 60;
  const formattedUptime = `${minutes}m ${seconds}s`;

  const scaleStyle = useAnimatedStyle(() => ({
    transform: [{ scale: withSpring(isActive ? 1.05 : 1) }],
  }));

  return (
    <View style={styles.container}>
      <Text style={styles.label}>Control de Bomba</Text>

      <View style={styles.modeSwitch}>
        <TouchableOpacity
          style={[styles.modeBtn, mode === 'manual' && styles.modeBtnActive]}
          onPress={() => onModeChange('manual')}>
          <Text style={styles.modeBtnText}>Manual</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.modeBtn, mode === 'auto' && styles.modeBtnActive]}
          onPress={() => onModeChange('auto')}>
          <Text style={styles.modeBtnText}>Auto</Text>
        </TouchableOpacity>
      </View>

      {mode === 'scheduled' && <Text style={styles.autoText}>Modo programado: controlado por horario del servidor</Text>}

      <Animated.View style={scaleStyle}>
        <TouchableOpacity onPress={onToggle} activeOpacity={0.8} disabled={disabled}>
          <LinearGradient
            colors={
              disabled
                ? ['#94A3B8', '#64748B']
                : isActive
                ? ['#10B981', '#059669']
                : ['#64748B', '#475569']
            }
            style={styles.button}>
            <Power size={32} color="#FFFFFF" strokeWidth={2.5} />
          </LinearGradient>
        </TouchableOpacity>
      </Animated.View>

      <Text style={[styles.status, isActive && styles.statusActive]}>
        {isActive ? 'ENCENDIDA' : 'APAGADA'}
      </Text>
      <Text style={styles.uptime}>Tiempo de funcionamiento: {formattedUptime}</Text>
      {mode === 'auto' && <Text style={styles.autoText}>Modo automático: controlado por servidor</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: 'center', padding: 16, backgroundColor: '#FFFFFF', borderRadius: 16 },
  label: { fontSize: 16, fontWeight: '600', color: '#0F172A', marginBottom: 8 },
  modeSwitch: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  modeBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, backgroundColor: '#E2E8F0' },
  modeBtnActive: { backgroundColor: '#0EA5E9' },
  modeBtnText: { color: '#0F172A', fontWeight: '600' },
  button: { width: 80, height: 80, borderRadius: 40, alignItems: 'center', justifyContent: 'center' },
  status: { fontSize: 14, fontWeight: '700', color: '#64748B', marginTop: 12, letterSpacing: 1 },
  statusActive: { color: '#10B981' },
  uptime: { marginTop: 6, color: '#475569' },
  autoText: { marginTop: 4, fontSize: 12, color: '#64748B' },
});