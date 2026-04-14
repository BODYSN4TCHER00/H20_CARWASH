import { View, Text, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  useAnimatedStyle,
  withSpring,
} from 'react-native-reanimated';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTankLevel } from '../hooks/useTankLevel';
import React from 'react';

interface TankVisualizerProps {
  level?: number;
  isLow?: boolean;
  optimalLevel?: number;
  lowLevel?: number;
}

const TANK_HEIGHT = 180;

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

function getMarkerTop(level: number) {
  const safeLevel = clamp(level, 0, 100);
  const fillHeight = (safeLevel / 100) * TANK_HEIGHT;
  return clamp(TANK_HEIGHT - fillHeight - 10, 6, TANK_HEIGHT - 22);
}

export default function TankVisualizer({
  level,
  isLow,
}: TankVisualizerProps) {
  const { percentage } = useTankLevel();
  const optimalLevel = 90;
  const lowLevel = 25;

  const rawLevel = percentage ?? level ?? 0;
  const currentLevel = Math.max(0, Math.min(100, rawLevel));
  const currentIsLow = isLow ?? currentLevel <= lowLevel;
  const waterHeight = (currentLevel / 100) * TANK_HEIGHT;

  const optimalTop = getMarkerTop(optimalLevel);
  const lowTop = getMarkerTop(lowLevel);

  const animatedStyle = useAnimatedStyle(() => {
    return {
      height: withSpring(waterHeight, {
        damping: 15,
        stiffness: 100,
      }),
    };
  });

  return (
    <View style={styles.container}>
      <View style={styles.tankContainer}>
        <View style={styles.tankFrame}>
          <View style={[styles.indicatorRow, { top: optimalTop }]}>
            <MaterialCommunityIcons name="waves" size={12} color="#10B981" />
            <Text style={styles.maxMinText}>MAX {optimalLevel}%</Text>
          </View>

          <View style={[styles.indicatorRow, { top: lowTop }]}>
            <MaterialCommunityIcons name="waves" size={12} color="#EF4444" />
            <Text style={styles.maxMinText}>MIN {lowLevel}%</Text>
          </View>

          <Animated.View style={[styles.waterContainer, animatedStyle]}>
            <LinearGradient
              colors={currentIsLow ? ['#F87171', '#DC2626'] : ['#38BDF8', '#0EA5E9']}
              style={styles.water}
            />
          </Animated.View>
        </View>

        <View style={styles.levelMarkers}>
          <Text style={styles.markerText}>100%</Text>
          <Text style={styles.markerText}>75%</Text>
          <Text style={styles.markerText}>50%</Text>
          <Text style={styles.markerText}>25%</Text>
          <Text style={styles.markerText}>0%</Text>
        </View>
      </View>

      <Text style={[styles.levelText, currentIsLow && styles.lowLevelText]}>
        {currentLevel.toFixed(2)}%
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  tankContainer: {
    width: 180,
    height: 220,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tankFrame: {
    width: 140,
    height: TANK_HEIGHT,
    borderWidth: 2,
    borderColor: '#CBD5E1',
    borderRadius: 20,
    overflow: 'hidden',
    backgroundColor: '#F8FAFC',
    position: 'relative',
    justifyContent: 'flex-end',
  },
  indicatorRow: {
    position: 'absolute',
    left: 10,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.8)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
    zIndex: 2,
  },
  waterContainer: {
    width: '100%',
  },
  water: {
    width: '100%',
    height: '100%',
  },
  levelMarkers: {
    height: TANK_HEIGHT,
    marginLeft: 8,
    justifyContent: 'space-between',
  },
  markerText: {
    fontSize: 12,
    color: '#94A3B8',
  },
  maxMinText: {
    marginLeft: 4,
    fontSize: 10,
    fontWeight: 'bold',
    color: '#475569',
  },
  levelText: {
    marginTop: 12,
    fontSize: 36,
    fontWeight: 'bold',
    color: '#0F172A',
  },
  lowLevelText: {
    color: '#DC2626',
  },
});