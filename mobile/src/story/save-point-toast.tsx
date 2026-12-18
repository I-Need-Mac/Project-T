import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, StyleSheet, Text, View } from 'react-native';
import { useAppearance, useLibrary } from './library';
import { readerCopy } from './reader-copy';

export function SavePointToast({ reduced, dismiss }: { reduced: boolean; dismiss: () => void }) {
  const t = useAppearance();
  const label = readerCopy[useLibrary().prefs.language].saved;
  const [progress] = useState(() => new Animated.Value(reduced ? 1 : 0));
  useEffect(() => {
    if (Platform.OS !== 'web') AccessibilityInfo.announceForAccessibility(label);
    if (reduced) {
      progress.setValue(1);
      const timer = setTimeout(dismiss, 1800);
      return () => clearTimeout(timer);
    }
    const motion = Animated.sequence([
      Animated.timing(progress, { toValue: 1, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.delay(1550),
      Animated.timing(progress, { toValue: 0, duration: 210, easing: Easing.in(Easing.cubic), useNativeDriver: true }),
    ]);
    motion.start(({ finished }) => { if (finished) dismiss(); });
    return () => motion.stop();
  }, [dismiss, label, progress, reduced]);

  return <View pointerEvents="none" style={s.clip}>
    <Animated.View accessible accessibilityLabel={label} style={[s.tab, {
      backgroundColor: t.card, borderColor: t.line, opacity: progress,
      transform: [{ translateX: progress.interpolate({ inputRange: [0, 1], outputRange: [260, 0] }) }],
    }]}>
      <View style={[s.seal, { backgroundColor: t.color }]}>
        <View style={[s.check, { borderColor: t.card }]} />
      </View>
      <Text style={[s.label, { color: t.color }]}>{label}</Text>
    </Animated.View>
  </View>;
}

const s = StyleSheet.create({
  clip: { position: 'absolute', top: 0, right: 0, left: 0, paddingVertical: 12, overflow: 'hidden', alignItems: 'flex-end' },
  tab: { flexDirection: 'row', alignItems: 'center', gap: 9, paddingVertical: 9, paddingLeft: 12, paddingRight: 18,
    borderWidth: StyleSheet.hairlineWidth, borderRightWidth: 0, borderTopLeftRadius: 24, borderBottomLeftRadius: 24,
    boxShadow: '0 2px 8px #26172120', maxWidth: '94%' },
  seal: { width: 21, height: 21, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  check: { width: 10, height: 6, borderLeftWidth: 2, borderBottomWidth: 2, transform: [{ rotate: '-45deg' }], marginBottom: 2 },
  label: { fontSize: 14, lineHeight: 20, fontWeight: '600', flexShrink: 1 },
});
