import React from 'react';
import { View, StyleSheet, Dimensions, ScrollView } from 'react-native';
import Svg, {
  Path,
  Line,
  Text as SvgText,
  Defs,
  LinearGradient,
  Stop,
  Circle,
} from 'react-native-svg';

interface DataPoint {
  time: string;
  value: number;
  dayLabel?: string;
}

interface LineChartProps {
  data: DataPoint[];
  width?: number;
  height?: number;
  minThreshold?: number;
  maxThreshold?: number;
  period?: 'today' | 'week' | 'month';
}

const formatTimeLabel = (time: string) => {
  const normalized = time.trim().toLowerCase();
  const existing12h = normalized.match(/^(\d{1,2}:\d{2})\s*([ap])\.?\s*m\.?$/i);

  if (existing12h) {
    const [, clock, meridiem] = existing12h;
    return `${clock} ${meridiem.toLowerCase()}m`;
  }

  const match24h = normalized.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
  if (!match24h) {
    return time;
  }

  const hours24 = Number(match24h[1]);
  const minutes = match24h[2];
  if (Number.isNaN(hours24) || hours24 < 0 || hours24 > 23) {
    return time;
  }

  const meridiem = hours24 >= 12 ? 'pm' : 'am';
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  const hoursText = hours12.toString().padStart(2, '0');
  return `${hoursText}:${minutes} ${meridiem}`;
};

const controlPoint = (
  current: [number, number],
  previous: [number, number],
  next: [number, number],
  isEnd?: boolean
) => {
  const p = previous || current;
  const n = next || current;
  const smoothing = 0.2;
  const o = {
    x: n[0] - p[0],
    y: n[1] - p[1],
  };
  const angle = Math.atan2(o.y, o.x) + (isEnd ? Math.PI : 0);
  const length = Math.sqrt(o.x * o.x + o.y * o.y) * smoothing;
  const x = current[0] + Math.cos(angle) * length;
  const y = current[1] + Math.sin(angle) * length;
  return [x, y];
};

export default function LineChart({
  data,
  width = Dimensions.get('window').width - 40,
  height = 220,
  minThreshold = 25,
  maxThreshold = 85,
  period = 'today',
}: LineChartProps) {
  if (!data || data.length === 0) {
    return <View style={[styles.container, { height }]} />;
  }

  const padding = { top: 20, right: 20, bottom: 30, left: 40 };
  const pointSpacing = 56;
  const innerWidth = Math.max(
    width,
    padding.left + padding.right + Math.max(1, data.length - 1) * pointSpacing,
  );
  const chartWidth = innerWidth - padding.left - padding.right;
  const chartHeight = height - padding.top - padding.bottom;

  const getY = (value: number) =>
    padding.top + chartHeight - ((value - 0) / 100) * chartHeight;

  const getXAxisLabel = (point: DataPoint) => {
    if (period === 'week' && point.dayLabel) {
      return point.dayLabel;
    }

    return formatTimeLabel(point.time);
  };

  // --- INICIO: Lógica para punto único ---
  if (data.length === 1) {
    const point = data[0];
    const x = padding.left + chartWidth / 2; // Centrar el punto
    const y = getY(point.value);

    return (
      <View style={styles.container}>
        <Svg width={width} height={height}>
          {/* Y-Axis Labels */}
          {[0, 25, 50, 75, 100].map((label) => (
            <SvgText
              key={`y-label-${label}`}
              x={padding.left - 10}
              y={getY(label) + 4}
              fill="#94A3B8"
              fontSize="10"
              textAnchor="end">
              {label}%
            </SvgText>
          ))}

          {/* Threshold Lines */}
          <Line
            x1={padding.left} y1={getY(maxThreshold)}
            x2={width - padding.right} y2={getY(maxThreshold)}
            stroke="#3B82F6" strokeWidth="1" strokeDasharray="4, 4"
          />
          <Line
            x1={padding.left} y1={getY(minThreshold)}
            x2={width - padding.right} y2={getY(minThreshold)}
            stroke="#EF4444" strokeWidth="1" strokeDasharray="4, 4"
          />

          {/* Punto único */}
          <Circle cx={x} cy={y} r="5" fill="#3B82F6" />
          <SvgText
            x={x}
            y={y - 15}
            fill="#0F172A"
            fontSize="12"
            fontWeight="bold"
            textAnchor="middle">
            {point.value.toFixed(1)}%
          </SvgText>
          <SvgText
            x={x}
            y={height - padding.bottom + 15}
            fill="#94A3B8"
            fontSize="10"
            textAnchor="middle">
            {getXAxisLabel(point)}
          </SvgText>
        </Svg>
      </View>
    );
  }
  // --- FIN: Lógica para punto único ---

  const getX = (index: number) =>
  padding.left + (chartWidth / (data.length - 1)) * index;

  const points = data.map((point, i) => [getX(i), getY(point.value)]);

  const linePath = points
    .map((point, i) => {
      if (i === 0) return `M ${point[0]},${point[1]}`;
      const [cpsX, cpsY] = controlPoint(
        points[i - 1] as [number, number],
        points[i - 2] as [number, number],
        point as [number, number]
      );
      const [cpeX, cpeY] = controlPoint(
        point as [number, number],
        points[i - 1] as [number, number],
        points[i + 1] as [number, number],
        true
      );
      return `C ${cpsX},${cpsY} ${cpeX},${cpeY} ${point[0]},${point[1]}`;
    })
    .join(' ');

  const areaPath = `${linePath} L ${getX(data.length - 1)},${
    height - padding.bottom
  } L ${padding.left},${height - padding.bottom} Z`;

  const yLabels = [0, 25, 50, 75, 100];

  return (
    <View style={styles.container}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator
        contentContainerStyle={styles.scrollContent}
      >
      <Svg width={innerWidth} height={height}>
        <Defs>
          <LinearGradient id="gradient" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor="#A5D8FF" stopOpacity="0.6" />
            <Stop offset="100%" stopColor="#E0F2FF" stopOpacity="0.1" />
          </LinearGradient>
        </Defs>

        {/* Y-Axis Labels and Grid Lines */}
        {yLabels.map((label) => (
          <SvgText
            key={`y-label-${label}`}
            x={padding.left - 10}
            y={getY(label) + 4}
            fill="#94A3B8"
            fontSize="10"
            textAnchor="end">
            {label}%
          </SvgText>
        ))}

        {/* Threshold Lines */}
        <Line
          x1={padding.left}
          y1={getY(maxThreshold)}
          x2={innerWidth - padding.right}
          y2={getY(maxThreshold)}
          stroke="#3B82F6"
          strokeWidth="1"
          strokeDasharray="4, 4"
        />
        <SvgText
          x={innerWidth - padding.right}
          y={getY(maxThreshold) - 5}
          fill="#3B82F6"
          fontSize="10"
          textAnchor="end">
          MAX
        </SvgText>

        <Line
          x1={padding.left}
          y1={getY(minThreshold)}
          x2={innerWidth - padding.right}
          y2={getY(minThreshold)}
          stroke="#EF4444"
          strokeWidth="1"
          strokeDasharray="4, 4"
        />
        <SvgText
          x={innerWidth - padding.right}
          y={getY(minThreshold) + 12}
          fill="#EF4444"
          fontSize="10"
          textAnchor="end">
          MIN
        </SvgText>

        {/* Chart Area and Line */}
        <Path d={areaPath} fill="url(#gradient)" />
        <Path
          d={linePath}
          fill="none"
          stroke="#3B82F6"
          strokeWidth={2.5}
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* X-Axis Labels */}
        {data.map((point, index) => {
          if (period === 'week') {
            const isDayTransition = index === 0 || point.dayLabel !== data[index - 1]?.dayLabel;
            const isLastPoint = index === data.length - 1;

            if (!isDayTransition && !isLastPoint) {
              return null;
            }

            return (
              <SvgText
                key={`x-label-week-${index}`}
                x={getX(index)}
                y={height - padding.bottom + 15}
                fill="#94A3B8"
                fontSize="10"
                textAnchor="middle">
                {getXAxisLabel(point)}
              </SvgText>
            );
          }

          const labelStep = Math.max(1, Math.floor(data.length / 6));
          if (
            index === 0 ||
            index === data.length - 1 ||
            index % labelStep === 0
          ) {
            return (
              <SvgText
                key={`x-label-${index}`}
                x={getX(index)}
                y={height - padding.bottom + 15}
                fill="#94A3B8"
                fontSize="10"
                textAnchor="middle">
                {getXAxisLabel(point)}
              </SvgText>
            );
          }
          return null;
        })}
      </Svg>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    paddingBottom: 4,
  },
});
