import { BackButton } from './reader-icons';
import { Image, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useWindowLayout } from './use-window-layout';
import { artwork } from './media';
import { useAppearance } from './library';
import { catalog } from './access';
import { titles, type BookId } from './books';
import { supported, useStore } from './store';

export function Restore() {
  const t = useAppearance();
  const { restore, busy, message } = useStore();
  return <View style={s.center}>
    {supported && <Pressable disabled={busy} accessibilityRole="button" style={s.restore} onPress={restore}>
      <Text style={[s.link, { color: t.color }]}>{busy ? '스토어 확인 중…' : '구매 복원'}</Text>
    </Pressable>}
    {!!message && <Text accessibilityLiveRegion="polite" style={[s.note, { color: t.muted }]}>{message}</Text>}
  </View>;
}

export function Offer({ id, preview, resume }: { id: BookId; preview?: () => void; resume?: boolean }) {
  const t = useAppearance();
  const { canBuy, prices, busy, buy, refresh, awaiting } = useStore();
  const { color, name } = titles[id];
  const price = prices[id];
  const pending = awaiting.includes(id);
  return <View style={{ gap: 9 }}>
    {preview && <Pressable accessibilityRole="button" onPress={preview} style={[s.button, { backgroundColor: color }]}>
      <Text style={s.light}>{resume ? '미리보기 이어 읽기' : '무료로 미리 읽기'}</Text>
    </Pressable>}
    {supported && canBuy && <Pressable accessibilityRole="button" disabled={busy || pending}
      onPress={() => price ? buy(id) : refresh()}
      style={[s.button, { borderColor: t.dark ? t.line : color, borderWidth: 1, backgroundColor: preview ? 'transparent' : color, opacity: busy ? .6 : 1 }]}>
      <Text style={[s.light, preview && { color: t.dark ? t.color : color }]}>{pending ? '결제 승인 대기 중' : busy ? '스토어 확인 중…' : price ? name + ' 구매  ·  ' + price : '가격 다시 불러오기'}</Text>
    </Pressable>}
    <Text style={[s.note, { color: t.muted }]}>{supported && !canBuy ? '현재 구매를 이용할 수 없어요. 무료 미리보기는 계속 읽을 수 있어요.' : '한 번 구매하면 이 작품의 모든 분기와 결말을 읽을 수 있어요.'}</Text>
    <Restore />
  </View>;
}

export function Introduction({ id, preview, leave, saved, resume }: {
  id: BookId; preview?: () => void; leave: () => void; saved: boolean; resume: boolean;
}) {
  const t = useAppearance();
  const layout = useWindowLayout();
  const info = catalog[id], title = titles[id];
  return <SafeAreaView style={{ flex: 1, backgroundColor: t.page }}>
    <ScrollView contentContainerStyle={[s.page, { paddingHorizontal: layout.gutter, maxWidth: layout.columns ? layout.shelfWidth : 560 }]}>
      <View style={s.row}>
        <BackButton onPress={leave} label="상점으로 돌아가기" style={{ marginLeft: -12 }} />
        <Text style={[s.note, { color: t.muted }]}>{info.genre}</Text>
      </View>
      <View style={layout.columns && s.spread}>
      <Image source={artwork[info.image]} resizeMode="contain" style={layout.columns ? { width: '44%', height: Math.min(420, layout.imageHeight) } : s.art} accessibilityLabel={title.name + ' 삽화'} />
      <View style={layout.columns && { flex: 1 }}>
      <Text style={[s.name, { color: t.dark ? t.color : title.color }]}>{title.name}</Text>
      <Text style={{ color: t.muted, marginTop: 5 }}>{title.author ? '글 · ' + title.author.display_name : '작가 미등록'}</Text>
      <Text style={[s.hook, { color: t.color }]} accessibilityRole="header">{info.hook}</Text>
      <Text style={[s.intro, { color: t.color }]}>{info.intro}</Text>
      {saved && <Text style={[s.saved, { color: t.dark ? t.color : title.color }]}>이전에 읽던 곳이 저장돼 있어요. 구매하면 그 자리에서 이어집니다.</Text>}
      <Offer id={id} preview={preview} resume={resume} />
      </View>
      </View>
    </ScrollView>
  </SafeAreaView>;
}

const s = StyleSheet.create({
  page: { width: '100%', maxWidth: 560, alignSelf: 'center', paddingHorizontal: 24, paddingBottom: 30 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  spread: { flexDirection: 'row', alignItems: 'center', gap: 28, marginTop: 16 },
  art: { width: '100%', height: 245, marginVertical: 10 },
  name: { fontFamily: Platform.OS === 'android' ? 'serif' : 'Georgia', fontSize: 20, fontWeight: 'bold' },
  hook: { color: '#282320', fontSize: 25, fontWeight: '700', lineHeight: 35, letterSpacing: -.7, marginTop: 10 },
  intro: { color: '#50473e', fontSize: 16, lineHeight: 27, marginTop: 14, marginBottom: 24 },
  saved: { marginBottom: 18, fontSize: 15, lineHeight: 23 },
  button: { minHeight: 52, borderRadius: 10, alignItems: 'center', justifyContent: 'center', padding: 12 },
  light: { fontSize: 16, fontWeight: '700', color: 'white' },
  note: { textAlign: 'center', fontSize: 13, lineHeight: 20, color: '#70665d' },
  center: { alignItems: 'center' },
  restore: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 6 },
  link: { color: '#56473c', fontWeight: '600', fontSize: 15 },
});
