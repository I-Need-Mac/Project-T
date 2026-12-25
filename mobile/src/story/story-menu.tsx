import { UiText } from './ui-text';
import { useEffect, useState } from 'react';
import { Animated, Easing, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAppearance, useLibrary } from './library';
import { readerCopy } from './reader-copy';

type Icon = 'notes' | 'rewind' | 'endings' | 'settings' | 'restart';

function MenuSymbol({ icon }: { icon: Icon }) {
  const { color } = useAppearance();
  const border = { borderColor: color };
  return <View accessible={false} style={s.icon}>
    {icon === 'notes' ? <View style={[border, { width: 18, height: 21, borderWidth: 1.6, borderRadius: 3, marginLeft: 2, padding: 3, gap: 3 }]}>
      {[10, 10, 6].map((width, i) => <View key={i} style={{ width, height: 1.5, backgroundColor: color }} />)}
    </View> : icon === 'settings' ? [3, 11, 19].map((top, i) =>
      <View key={top} style={[s.rail, { top, backgroundColor: color }]}>
        <View style={[s.knob, { left: i === 1 ? 12 : 4, backgroundColor: color }]} />
      </View>) : icon === 'endings' ? <>
      <View style={[s.book, border]} /><View style={[s.spine, { backgroundColor: color }]} />
    </> : icon === 'rewind' ? <>
      <View style={[s.returnLine, border]} /><View style={[s.arrow, border]} />
    </> : <>
      <View style={[s.circle, border, { borderLeftColor: 'transparent' }]} />
      <View style={[s.arrow, border, { top: 0, left: 4, transform: [{ rotate: '8deg' }] }]} />
    </>}
  </View>;
}

type Props = {
  full: boolean; reduced: boolean; previous?: string;
  close: () => void; open: (name: Icon) => void;
};

export function StoryMenu({ full, reduced, previous, close, open }: Props) {
  const t = useAppearance();
  const copy = readerCopy[useLibrary().prefs.language];
  const [offset] = useState(() => new Animated.Value(reduced ? 0 : 360));
  useEffect(() => {
    const slide = Animated.timing(offset, { toValue: 0, duration: reduced ? 0 : 230,
      easing: Easing.out(Easing.cubic), useNativeDriver: true });
    slide.start();
    return () => slide.stop();
  }, [offset, reduced]);
  const row = (icon: Icon, label: string, note?: string, disabled = false) =>
    <Pressable accessibilityRole="button" disabled={disabled} accessibilityState={{ disabled }}
      onPress={() => open(icon)} style={({ pressed }) => [s.row, { borderColor: t.line,
        backgroundColor: pressed ? t.panel : undefined, opacity: disabled ? .55 : 1 }]}>
      <MenuSymbol icon={icon} />
      <View style={s.copy}>
        <UiText style={[s.label, { color: t.color }]}>{label}</UiText>
        {!!note && <UiText numberOfLines={previous && icon === 'rewind' ? 2 : undefined} style={[s.note, { color: t.muted }]}>{note}</UiText>}
      </View>
      {!disabled && <Text style={{ color: t.muted, fontSize: 23 }}>›</Text>}
    </Pressable>;
  return <View style={s.shade}>
    <Pressable accessible={false} onPress={close} style={StyleSheet.absoluteFill} />
    <Animated.View style={[s.side, { backgroundColor: t.page, transform: [{ translateX: offset }] }]}>
      <SafeAreaView style={s.copy} accessibilityViewIsModal>
        <View style={s.header}>
          <Text accessibilityRole="header" style={[s.title, { color: t.color }]}>{copy.menu}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel={copy.close} onPress={close} style={s.close}>
            <Text style={{ fontSize: 26, color: t.muted }}>×</Text>
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={{ paddingHorizontal: 20 }}>
          {row('rewind', copy.rewind, previous ?? copy.noCheckpoint, !previous)}
          {row('notes', copy.notes, copy.noteHint)}
          {full && row('endings', copy.endings)}
          {row('settings', copy.settings)}
          {row('restart', copy.startOver)}
        </ScrollView>
      </SafeAreaView>
    </Animated.View>
  </View>;
}

function MoonDivider() {
  const t = useAppearance();
  const gold = t.dark ? '#e0bc7e' : '#99652e';
  return <View style={s.divider} accessible={false}>
    <View style={[s.rule, { backgroundColor: gold }]} />
    <View style={[s.diamond, { backgroundColor: gold }]} />
    <View style={[s.moon, { backgroundColor: gold }]}>
      <View style={[s.moon, { backgroundColor: t.page, left: 6, top: -4 }]} />
    </View>
    <View style={[s.diamond, { backgroundColor: gold }]} />
    <View style={[s.rule, { backgroundColor: gold }]} />
  </View>;
}

export function StoryConfirmDialog({ title, info, action, previous, retained, cancel, confirm }: {
  title: string; info: string; action: string; previous?: string; retained?: string;
  cancel: () => void; confirm: () => void;
}) {
  const t = useAppearance();
  const copy = readerCopy[useLibrary().prefs.language];
  return <View style={[s.shade, { alignItems: 'center', justifyContent: 'center', padding: 20 }, retained && { backgroundColor: '#100f11a8' }]}>
    <Pressable accessible={false} style={StyleSheet.absoluteFill} onPress={cancel} />
    <View accessibilityViewIsModal style={[s.dialog, { backgroundColor: t.page }]}>
      <ScrollView>
        {retained && <MoonDivider />}
        <UiText accessibilityRole="header" style={[{ color: t.color, fontSize: 19, fontWeight: '700' }, retained && s.restartTitle]}>{title}</UiText>
        {previous && <Text style={[s.quote, { backgroundColor: t.panel, color: t.color }]}>{previous}</Text>}
        {retained ? <View style={{ gap: 4, marginTop: 15 }}>
          <UiText style={[s.restartBody, { color: t.muted }]}>{info}</UiText>
          <UiText style={[s.restartBody, { color: t.color, fontWeight: '600' }]}>{retained}</UiText>
        </View> : <UiText style={{ fontSize: 15, lineHeight: 23, color: t.muted }}>{info}</UiText>}
      </ScrollView>
      <View style={[s.buttons, retained && { marginTop: 26 }]}>
        <Pressable accessibilityRole="button" onPress={cancel} style={({ pressed }) => [s.button, { backgroundColor: t.panel, opacity: pressed ? 0.65 : 1 }, retained && { backgroundColor: t.page, borderWidth: 1, borderColor: t.line }]}>
          <Text style={{ color: t.color }}>{copy.cancel}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={confirm} style={({ pressed }) => [s.button, { backgroundColor: t.color, opacity: pressed ? 0.65 : 1 }, retained && { flex: 1.55 }]}>
          <Text style={{ color: t.page, fontWeight: '700' }}>{action}</Text>
        </Pressable>
      </View>
    </View>
  </View>;
}

const s = StyleSheet.create({
  shade: { flex: 1, backgroundColor: '#211c1870', alignItems: 'flex-end' },
  side: { width: '86%', maxWidth: 360, flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', paddingLeft: 20, paddingRight: 8, paddingVertical: 12 },
  title: { flex: 1, fontSize: 21, fontWeight: '700' },
  close: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 13, paddingVertical: 12, minHeight: 54, borderTopWidth: StyleSheet.hairlineWidth },
  copy: { flex: 1 },
  label: { fontSize: 16, lineHeight: 23, fontWeight: '600' },
  note: { fontSize: 13, lineHeight: 19, marginTop: 4 },
  divider: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 11, marginTop: 8, marginBottom: 18 },
  rule: { width: 42, height: 1, opacity: .48 },
  diamond: { width: 4, height: 4, transform: [{ rotate: '45deg' }] },
  moon: { width: 24, height: 24, borderRadius: 12 },
  restartTitle: { fontFamily: Platform.select({ ios: 'AppleMyungjo', android: 'serif', default: 'AppleMyungjo, serif' }),
    textAlign: 'center', fontSize: 22, lineHeight: 32 },
  restartBody: { fontSize: 15, lineHeight: 23, textAlign: 'center' },
  dialog: { width: '100%', maxWidth: 380, maxHeight: '85%', borderRadius: 20, padding: 22 },
  quote: { marginVertical: 16, padding: 12, borderRadius: 10, fontSize: 16, lineHeight: 23 },
  buttons: { flexDirection: 'row', gap: 10, marginTop: 20 },
  button: { flex: 1, minHeight: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 10 },
  icon: { width: 24, height: 24 },
  rail: { position: 'absolute', left: 2, height: 1.7, width: 20, borderRadius: 1 },
  knob: { position: 'absolute', top: -2, width: 6, height: 6, borderRadius: 3 },
  book: { position: 'absolute', top: 4, left: 1, width: 22, height: 17, borderWidth: 1.7, borderRadius: 3 },
  spine: { position: 'absolute', left: 11, top: 5, width: 1.7, height: 15 },
  arrow: { position: 'absolute', left: 3, top: 3, width: 9, height: 9, borderLeftWidth: 2, borderBottomWidth: 2, transform: [{ rotate: '45deg' }] },
  returnLine: { position: 'absolute', top: 6.5, left: 3, width: 19, height: 14, borderWidth: 2, borderLeftWidth: 0, borderTopRightRadius: 8, borderBottomRightRadius: 8 },
  circle: { position: 'absolute', top: 2, left: 2, width: 20, height: 20, borderRadius: 10, borderWidth: 2, transform: [{ rotate: '15deg' }] },
});
