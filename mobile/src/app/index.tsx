import { hasInstalledPack, needsPack } from '../story/downloads';
import { router } from 'expo-router';
import { Image, Pressable, ScrollView, StyleSheet, Text, View, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { artwork } from '../story/media';
import { bookIds, books, titles, type BookId } from '../story/books';
import { useLibrary } from '../story/library';
import { useMemo, useState } from 'react';
import { ReadingSettings, Sheet } from '../story/reading-settings';
import { useWindowLayout } from '../story/use-window-layout';
import { Restore } from '../story/offer';
import { useStore } from '../story/store';
import { catalog, access } from '../story/access';

export default function Shelf() {
  const layout = useWindowLayout();
  const [settings, setSettings] = useState(false);
  const { shelf, ready, issue, theme } = useLibrary();
  const s = useMemo(() => shelfStyles(theme), [theme]);
  const { owned, prices, downloads } = useStore();
  const [selected, setSelected] = useState<'mine' | 'shop'>();
  const tab = selected ?? (owned.length ? 'mine' : 'shop');
  const ids = bookIds.filter(id => owned.includes(id) === (tab === 'mine'));
  function open(id: BookId) {
    if (!ready) return;
    router.push({ pathname: '/book/[id]', params: { id } });
  }
  return <SafeAreaView style={s.safe}>
    <ScrollView contentContainerStyle={[s.page, { paddingHorizontal: layout.gutter, maxWidth: layout.columns ? layout.shelfWidth : 640 }]}>
      <View style={s.mast}><Text style={s.brand}>문장사이</Text><Pressable
        disabled={!ready} accessibilityRole="button" accessibilityLabel="설정" onPress={() => setSettings(true)} style={s.settings}>
        <Text style={s.action}>설정</Text>
      </Pressable></View>
      <View style={s.tabs}>
        {(['mine', 'shop'] as const).map(key => <Pressable key={key} accessibilityRole="tab"
          accessibilityState={{ selected: key === tab }} onPress={() => setSelected(key)}
          style={[s.tab, key === tab && s.active]}>
          <Text style={[s.tabText, key === tab && s.ink]}>{key === 'mine' ? '내가 구매한 스토리' : '상점'}　{key === 'mine' ? owned.length : bookIds.length - owned.length}</Text>
        </Pressable>)}
      </View>
      {issue ? <Text accessibilityRole="alert" style={s.error}>{issue}</Text> : null}
      {!ids.length && <View style={s.empty}>
        <Text style={s.emptyTitle}>{!bookIds.length ? '스토리 목록을 불러오지 못했어요. 연결을 확인하고 앱을 다시 열어 주세요.' : tab === 'mine' ? '아직 구매한 스토리가 없어요.' : '모든 스토리를 소장하고 있어요.'}</Text>
        {!!bookIds.length && <Pressable accessibilityRole="button" onPress={() => setSelected(tab === 'mine' ? 'shop' : 'mine')} style={s.browse}>
          <Text style={{ color: theme.page, fontWeight: '600' }}>{tab === 'mine' ? '상점에서 무료로 미리 읽기' : '내 스토리 읽기'}</Text>
        </Pressable>}
      </View>}
      <View style={layout.columns && s.grid}>
      {ids.map(id => {
        const title = titles[id], progress = shelf[id];
        const mine = owned.includes(id);
        const preview = progress && access(id, progress, mine);
        const action = !ready ? '불러오는 중' : mine && downloads[id] === 'loading' ? '다운로드 중'
          : mine && downloads[id] === 'error' ? hasInstalledPack(id) ? '기존 버전 읽기' : '다운로드 재시도' : mine && needsPack(id) ? '다운로드' : mine ? !progress ? '읽기 시작' : books[id].endings[progress.run.node] ? '결말 보기' : '이어 읽기'
          : preview === 'boundary' || preview === 'locked' ? '본편 보기' : progress ? '미리보기 계속' : '무료 미리보기';
        return <Pressable accessibilityRole="button" accessibilityLabel={title.name + ' ' + (title.author?.display_name ?? '작가 미등록') + ' ' + action} disabled={!ready}
          key={id} onPress={() => open(id)} style={({ pressed }) => [s.card, layout.columns && { width: '49%' }, pressed && s.pressed]}>
          <View style={[s.cover, { backgroundColor: title.color }]}>
            {artwork[mine ? title.cover : catalog[id].image] ? <Image source={artwork[mine ? title.cover : catalog[id].image]} resizeMode="cover" style={{ width: '100%', height: '100%' }} /> : <Text style={s.coverTitle}>{title.name}</Text>}
          </View>
          <View style={s.cardBody}>
            <View style={s.row}><Text style={[s.title, { color: theme.dark ? theme.color : title.color }]}>{title.name}</Text><Text style={s.action}>{action}  ›</Text></View>
            <Text style={s.caption}>{title.author ? '글 · ' + title.author.display_name : '작가 미등록'}</Text>
            <Text style={s.description}>{title.description}</Text>
            <View style={[s.row, { marginTop: 12 }]}>
              <Text style={s.caption}>{catalog[id].genre}</Text>
              <Text style={[s.action, { color: theme.dark ? theme.color : title.color }]}>{mine ? '소장 중' : prices[id] ?? '작품별 구매'}</Text>
            </View>
          </View>
        </Pressable>;
      })}
      </View>
      <Restore />
    </ScrollView>
    {settings && <Sheet full title="설정" close={() => setSettings(false)}><ReadingSettings /></Sheet>}
  </SafeAreaView>;
}
const serif = Platform.select({ ios: 'Georgia', android: 'serif', default: 'Georgia' });
const shelfStyles = (t: ReturnType<typeof useLibrary>['theme']) => StyleSheet.create({
  safe: { flex: 1, backgroundColor: t.page }, page: { width: '100%', maxWidth: 640, alignSelf: 'center', paddingHorizontal: 24, paddingBottom: 32 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  mast: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 6, borderBottomWidth: 1, borderColor: t.line },
  settings: { minHeight: 44, justifyContent: 'center', paddingLeft: 12 },
  brand: { fontFamily: serif, fontSize: 25, color: t.color, letterSpacing: -1 }, caption: { color: t.muted, fontSize: 12 },
  tabs: { flexDirection: 'row', marginBottom: 22, marginTop: 12 },
  tab: { flexGrow: 1, flexShrink: 1, alignItems: 'center', paddingVertical: 16, borderBottomWidth: 2, borderColor: t.line },
  active: { borderColor: t.color }, tabText: { textAlign: 'center', color: t.muted, fontSize: 15 }, ink: { fontWeight: '700', color: t.color },
  empty: { paddingVertical: 78, alignItems: 'center', gap: 22 }, emptyTitle: { fontSize: 18, color: t.color },
  browse: { padding: 16, backgroundColor: t.color, borderRadius: 10 },
  card: { backgroundColor: t.card, borderWidth: 1, borderColor: t.line, borderRadius: 10, overflow: 'hidden', marginBottom: 20 },
  coverTitle: { margin: 18, color: 'white', fontSize: 30, fontFamily: serif },
  cover: { width: '100%', aspectRatio: 2.25 }, cardBody: { paddingHorizontal: 17, paddingVertical: 14 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 28, fontFamily: serif, fontWeight: 'bold', letterSpacing: -1 },
  action: { color: t.color, fontSize: 14, fontWeight: '600' }, description: { color: t.muted, fontSize: 14, lineHeight: 21, marginTop: 5 },
  pressed: { opacity: .82 }, error: { color: t.dark ? '#ffaba5' : '#9e332d', paddingVertical: 10 },
});
