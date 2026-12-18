import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useAppearance } from './library';

export function DownloadProgress({ label, percent }: { label: string; percent?: number }) {
  const theme = useAppearance();
  return <View accessible accessibilityRole="progressbar" accessibilityLabel={label}
    accessibilityState={{ busy: true }} accessibilityValue={{ min: 0, max: 100, now: percent }} style={styles.block}>
    <View style={styles.row}>
      <Text style={[styles.label, { color: theme.muted }]}>{label}</Text>
      {percent === undefined ? <ActivityIndicator size="small" color={theme.color} />
        : <Text style={[styles.percent, { color: theme.color }]}>{percent}%</Text>}
    </View>
    <View style={[styles.track, { backgroundColor: theme.line }]}>
      <View style={[styles.fill, { backgroundColor: theme.color, width: `${percent ?? 0}%` }]} />
    </View>
  </View>;
}

const styles = StyleSheet.create({
  block: { paddingVertical: 8, gap: 6 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  label: { fontSize: 13, flexShrink: 1 },
  percent: { fontSize: 13, fontVariant: ['tabular-nums'] },
  track: { height: 4, borderRadius: 2, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 2 },
});
