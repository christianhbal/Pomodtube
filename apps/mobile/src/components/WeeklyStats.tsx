import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { DayStat, StatsRange } from '../lib/sessionHistory';
import { glass, radius } from '../theme';

function formatMinutes(total: number): string {
  if (total < 60) return `${total} min`;

  const hours = Math.floor(total / 60);
  const minutes = total % 60;
  return minutes === 0 ? `${hours} h` : `${hours} h ${minutes} min`;
}

/** Versión corta para las etiquetas de cada día: 150 → "2h 30m". */
function formatDayMinutes(total: number): string {
  if (total < 60) return `${total}m`;

  const hours = Math.floor(total / 60);
  const minutes = total % 60;
  return minutes === 0 ? `${hours}h` : `${hours}h ${minutes}m`;
}

const RANGE_LABELS: Record<StatsRange, string> = {
  week: 'Semana',
  month: 'Mes',
};

type Props = {
  days: DayStat[];
  totalMinutes: number;
  range: StatsRange;
  onRangeChange: (range: StatsRange) => void;
};

export function WeeklyStats({
  days,
  totalMinutes,
  range,
  onRangeChange,
}: Props) {
  const [plotHeight, setPlotHeight] = useState(0);
  const isMonth = range === 'month';

  const maxMinutes = Math.max(1, ...days.map((day) => day.minutes));
  const maxHours = Math.max(1, Math.ceil(maxMinutes / 60));
  const hours = Array.from({ length: maxHours + 1 }, (_, index) => maxHours - index);

  // Promedio diario: total del período dividido por los días corridos desde
  // el inicio (lunes en semana; día 1 en mes) hasta hoy, inclusive.
  const now = new Date();
  const elapsedDays = isMonth
    ? Math.max(1, now.getDate())
    : Math.max(1, ((now.getDay() + 6) % 7) + 1);
  const averageMinutes = Math.round(totalMinutes / elapsedDays);
  const totalLabel = isMonth ? 'Total mes' : 'Total semana';

  // Etiquetas cada 1 h, salvo que no quepan: ahí se saltan horas.
  const step = Math.max(
    1,
    Math.ceil((14 * maxHours) / Math.max(plotHeight, 1)),
  );
  const labelHours = hours.filter(
    (hour) => hour === 0 || hour === maxHours || hour % step === 0,
  );

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.segmented}>
          {(['week', 'month'] as const).map((option) => {
            const active = range === option;

            return (
              <Pressable
                key={option}
                onPress={() => onRangeChange(option)}
                accessibilityRole="button"
                accessibilityLabel={
                  option === 'week' ? 'Ver semana' : 'Ver mes'
                }
                accessibilityState={{ selected: active }}
                style={[styles.segment, active && styles.segmentActive]}
              >
                <Text
                  style={[
                    styles.segmentText,
                    active && styles.segmentTextActive,
                  ]}
                >
                  {RANGE_LABELS[option]}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.summary}>
          <View style={styles.averageRow}>
            <Text style={styles.averageValue}>
              {formatMinutes(averageMinutes)}
            </Text>
            <Text style={styles.averageUnit}>/día</Text>
          </View>
          <Text style={styles.total}>
            {totalLabel}: {formatMinutes(totalMinutes)}
          </Text>
        </View>
      </View>

      <View style={styles.chart}>
        <View style={styles.axis}>
          {labelHours.map((hour) => (
            <Text
              key={hour}
              style={[styles.axisLabel, { bottom: `${(hour / maxHours) * 100}%` }]}
            >
              {hour}h
            </Text>
          ))}
        </View>

        <View
          style={styles.plot}
          onLayout={(event) => setPlotHeight(event.nativeEvent.layout.height)}
        >
          {hours.map((hour) => (
            <View
              key={hour}
              style={[styles.gridline, { bottom: `${(hour / maxHours) * 100}%` }]}
            />
          ))}

          <View style={[styles.bars, isMonth && styles.barsMonth]}>
            {days.map((day) => {
              const percent = Math.max(
                day.minutes === 0 ? 1.5 : 4,
                (day.minutes / (maxHours * 60)) * 100,
              );

              return (
                <View key={day.key} style={styles.column}>
                  <View
                    style={[
                      styles.bar,
                      isMonth && styles.barMonth,
                      {
                        height: `${percent}%`,
                        backgroundColor: day.isToday ? glass.accent : '#4C7BC0',
                        opacity: day.minutes === 0 ? 0.28 : 1,
                      },
                    ]}
                  />
                </View>
              );
            })}
          </View>
        </View>
      </View>

      <View style={[styles.labels, isMonth && styles.labelsMonth]}>
        <View style={styles.axisSpacer} />

        {days.map((day) => (
          <View key={day.key} style={styles.labelColumn}>
            <Text
              numberOfLines={1}
              style={[
                styles.label,
                isMonth && styles.labelMonth,
                day.isToday && styles.labelToday,
              ]}
            >
              {day.label}
            </Text>
            {!isMonth ? (
              <Text
                numberOfLines={1}
                style={[styles.minutes, day.isToday && styles.minutesToday]}
              >
                {day.minutes > 0 ? formatDayMinutes(day.minutes) : '—'}
              </Text>
            ) : null}
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: glass.panel,
    borderWidth: 1,
    borderColor: glass.border,
    borderRadius: 18,
    padding: 12,
    gap: 6,
    shadowColor: glass.shadow,
    shadowOpacity: 0.22,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 6,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  segmented: {
    flexDirection: 'row',
    padding: 2,
    gap: 2,
    borderRadius: radius.pill,
    backgroundColor: glass.field,
    borderWidth: 1,
    borderColor: glass.borderSoft,
  },
  segment: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  segmentActive: {
    backgroundColor: glass.fieldStrong,
    borderWidth: 1,
    borderColor: glass.border,
  },
  segmentText: {
    color: glass.muted,
    fontSize: 10,
    fontWeight: '600',
  },
  segmentTextActive: {
    color: glass.text,
  },
  summary: {
    alignItems: 'flex-end',
  },
  averageRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 2,
  },
  averageValue: {
    color: glass.accent,
    fontSize: 18,
    fontWeight: '500',
    lineHeight: 20,
    letterSpacing: -0.2,
    fontVariant: ['tabular-nums'],
  },
  averageUnit: {
    color: glass.muted,
    fontSize: 10,
    fontWeight: '500',
  },
  total: {
    color: glass.muted,
    fontSize: 9.5,
    fontWeight: '400',
    lineHeight: 12,
    letterSpacing: 0.1,
  },
  chart: {
    flex: 1,
    flexDirection: 'row',
    gap: 5,
    paddingTop: 7,
  },
  axis: {
    width: 20,
    position: 'relative',
  },
  axisLabel: {
    position: 'absolute',
    right: 0,
    color: glass.muted,
    fontSize: 9,
    lineHeight: 10,
    fontVariant: ['tabular-nums'],
  },
  plot: {
    flex: 1,
    position: 'relative',
  },
  gridline: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: StyleSheet.hairlineWidth,
    backgroundColor: glass.borderSoft,
  },
  bars: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 4,
  },
  barsMonth: {
    gap: 1,
  },
  column: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  bar: {
    width: '54%',
    maxWidth: 34,
    minHeight: 3,
    borderRadius: 3,
  },
  barMonth: {
    width: '68%',
    maxWidth: 14,
    borderRadius: 2,
  },
  labels: {
    flexDirection: 'row',
    gap: 4,
  },
  labelsMonth: {
    gap: 1,
  },
  axisSpacer: {
    width: 20,
  },
  labelColumn: {
    flex: 1,
    alignItems: 'center',
  },
  label: {
    color: glass.muted,
    fontSize: 9,
    lineHeight: 11,
  },
  labelMonth: {
    fontSize: 8,
    lineHeight: 10,
  },
  labelToday: {
    color: glass.accent,
    fontWeight: '700',
  },
  minutes: {
    color: glass.muted,
    fontSize: 8,
    lineHeight: 10,
    fontVariant: ['tabular-nums'],
  },
  minutesToday: {
    color: glass.accent,
    fontWeight: '700',
  },
});
