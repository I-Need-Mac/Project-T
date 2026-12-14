import { useEffect, useState } from 'react';
import { Animated, Easing, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAppearance } from './library';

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
        <Text style={[s.label, { color: t.color }]}>{label}</Text>
        {!!note && <Text numberOfLines={2} style={[s.note, { color: t.muted }]}>{note}</Text>}
      </View>
      {!disabled && <Text style={{ color: t.muted, fontSize: 23 }}>›</Text>}
    </Pressable>;
  return <View style={s.shade}>
    <Pressable accessible={false} onPress={close} style={StyleSheet.absoluteFill} />
    <Animated.View style={[s.side, { backgroundColor: t.page, transform: [{ translateX: offset }] }]}>
      <SafeAreaView style={s.copy} accessibilityViewIsModal>
        <View style={s.header}>
          <Text accessibilityRole="header" style={[s.title, { color: t.color }]}>스토리 메뉴</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="닫기" onPress={close} style={s.close}>
            <Text style={{ fontSize: 26, color: t.muted }}>×</Text>
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={{ paddingHorizontal: 20 }}>
          {row('rewind', '이전 중요 선택지로 돌아가기', previous ?? '아직 저장된 중요 선택지가 없어요.', !previous)}
          {row('notes', '메모', '문장을 길게 눌러 인용할 수 있어요.')}
          {full && row('endings', '발견한 결말')}
          {row('settings', '설정', '화면 · 읽기 · 사운드')}
          {row('restart', '처음부터 다시 읽기')}
        </ScrollView>
      </SafeAreaView>
    </Animated.View>
  </View>;
}

export function RewindDialog({ previous, cancel, confirm }: {
  previous: string; cancel: () => void; confirm: () => void;
}) {
  const t = useAppearance();
  return <View style={[s.shade, { alignItems: 'center', justifyContent: 'center', padding: 20 }]}>
    <Pressable accessible={false} style={StyleSheet.absoluteFill} onPress={cancel} />
    <View accessibilityViewIsModal style={[s.dialog, { backgroundColor: t.page }]}>
      <ScrollView>
        <Text accessibilityRole="header" style={{ color: t.color, fontSize: 19, fontWeight: '700' }}>이 선택지로 돌아갈까요?</Text>
        <Text style={[s.quote, { backgroundColor: t.panel, color: t.color }]}>{previous}</Text>
        <Text style={{ fontSize: 15, lineHeight: 23, color: t.muted }}>선택 직전의 소지품과 재화로 돌아가요. 그 이후의 진행은 사라지고, 발견한 결말은 남아요.</Text>
      </ScrollView>
      <View style={s.buttons}>
        <Pressable accessibilityRole="button" onPress={cancel} style={[s.button, { backgroundColor: t.panel }]}>
          <Text style={{ color: t.color }}>취소</Text>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={confirm} style={[s.button, { backgroundColor: t.color }]}>
          <Text style={{ color: t.page, fontWeight: '700' }}>돌아가기</Text>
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
  row: { flexDirection: 'row', alignItems: 'center', gap: 13, paddingVertical: 17, minHeight: 60, borderTopWidth: StyleSheet.hairlineWidth },
  copy: { flex: 1 },
  label: { fontSize: 16, lineHeight: 23, fontWeight: '600' },
  note: { fontSize: 13, lineHeight: 19, marginTop: 4 },
  dialog: { width: '100%', maxWidth: 380, maxHeight: '85%', borderRadius: 20, padding: 22 },
  quote: { marginVertical: 16, padding: 12, borderRadius: 10, fontSize: 16, lineHeight: 23 },
  buttons: { flexDirection: 'row', gap: 10, marginTop: 20 },
  button: { flex: 1, minHeight: 46, alignItems: 'center', justifyContent: 'center', borderRadius: 10 },
  icon: { width: 24, height: 24 },
  rail: { position: 'absolute', left: 2, height: 1.7, width: 20, borderRadius: 1 },
  knob: { position: 'absolute', top: -2, width: 6, height: 6, borderRadius: 3 },
  book: { position: 'absolute', top: 4, left: 1, width: 22, height: 17, borderWidth: 1.7, borderRadius: 3 },
  spine: { position: 'absolute', left: 11, top: 5, width: 1.7, height: 15 },
  arrow: { position: 'absolute', left: 3, top: 3, width: 9, height: 9, borderLeftWidth: 2, borderBottomWidth: 2, transform: [{ rotate: '45deg' }] },
  returnLine: { position: 'absolute', top: 6.5, left: 3, width: 19, height: 14, borderWidth: 2, borderLeftWidth: 0, borderTopRightRadius: 8, borderBottomRightRadius: 8 },
  circle: { position: 'absolute', top: 2, left: 2, width: 20, height: 20, borderRadius: 10, borderWidth: 2, transform: [{ rotate: '15deg' }] },
});
