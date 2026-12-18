import { settingsCopy } from './settings-copy';
import { useAppearance, useLibrary } from './library';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

export function BackButton({ onPress, label, disabled = false, style }: {
  onPress: () => void; label?: string; disabled?: boolean; style?: StyleProp<ViewStyle>;
}) {
  const { theme: t, prefs } = useLibrary();
  return <Pressable accessibilityRole="button" accessibilityLabel={label ?? settingsCopy[prefs.language].back} disabled={disabled}
    onPress={onPress} hitSlop={6} style={({ pressed }) => [s.back, style,
      { backgroundColor: pressed ? t.panel : 'transparent', opacity: disabled ? .4 : 1 }]}>
    <View accessible={false} style={[s.chevron, { borderColor: t.color }]} />
  </Pressable>;
}

export function InventoryIcon({ color }: { color: string }) {
  return <View accessible={false} style={s.icon}>
    <View style={[s.handle, { borderColor: color }]} />
    <View style={[s.pack, { borderColor: color }]}>
      <View style={[s.tag, { backgroundColor: color }]} />
      <View style={[s.pocket, { borderColor: color }]} />
    </View>
  </View>;
}

export function MenuIcon() {
  const { color } = useAppearance();
  return <View accessible={false} style={[s.icon, s.stack]}>
    <View style={[s.line, { backgroundColor: color }]} /><View style={[s.line, { backgroundColor: color }]} /><View style={[s.line, { backgroundColor: color }]} />
  </View>;
}

const ink = '#4c3e33';
const stroke = { borderColor: ink, borderWidth: 1.8 };
const s = StyleSheet.create({
  back: { width: 56, height: 52, justifyContent: 'center', alignItems: 'center', borderRadius: 16 },
  chevron: { width: 19, height: 19, borderLeftWidth: 3, borderBottomWidth: 3, borderRadius: 2,
    marginLeft: 8, transform: [{ rotate: '45deg' }] },
  icon: { width: 24, height: 24, alignItems: 'center' },
  handle: { ...stroke, width: 9, height: 5, borderBottomWidth: 0, borderTopLeftRadius: 4, borderTopRightRadius: 4, marginTop: 1 },
  pack: { ...stroke, width: 19, height: 18, marginTop: -1, alignItems: 'center',
    borderTopLeftRadius: 7, borderTopRightRadius: 7, borderBottomLeftRadius: 4, borderBottomRightRadius: 4 },
  tag: { width: 5, height: 1.8, marginTop: 3, backgroundColor: ink, borderRadius: 1 },
  pocket: { ...stroke, width: 11, height: 7, borderBottomWidth: 0, borderTopLeftRadius: 3, borderTopRightRadius: 3, marginTop: 2.6 },
  stack: { justifyContent: 'center', gap: 4.5 },
  line: { height: 2, width: 20, borderRadius: 1, backgroundColor: ink },
});
