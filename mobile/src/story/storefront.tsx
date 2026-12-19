import { useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { StorySummary } from './story-summary';
import { titles } from './books';
import { access, catalog } from './access';
import { discover } from './discovery';
import { artwork } from './media';
import { useLibrary } from './library';
import { shelfCopy } from './shelf-copy';
import { BuyButton } from './offer';
import { useWindowLayout } from './use-window-layout';

const labels = {
  ko: { purchased: '구매함', detail: '구매 상세', search: '제목, 작가, 장르 검색', clear: '검색어 지우기', popular: '주간 인기 순위', week: '최근 7일', browse: '스토리 둘러보기', pending: '주간 인기 순위 집계 중', all: '전체', stories: '전체 스토리', results: '검색 결과', empty: '조건에 맞는 스토리가 없어요.', reset: '전체 보기' },
  en: { purchased: 'Purchased', detail: 'View offer', search: 'Title, author or genre', clear: 'Clear search', popular: 'Weekly rankings', week: 'Last 7 days', browse: 'Discover', pending: 'Weekly rankings pending', all: 'All', stories: 'All stories', results: 'Results', empty: 'No matching stories.', reset: 'Show all' },
  ja: { purchased: '購入済み', detail: '購入詳細', search: 'タイトル・作者・ジャンルで検索', clear: '検索をクリア', popular: '週間人気ランキング', week: '直近7日間', browse: '作品を探す', pending: '週間人気ランキング集計中', all: 'すべて', stories: 'すべての作品', results: '検索結果', empty: '該当する作品がありません。', reset: 'すべて表示' },
};

export function Storefront({ ids, owned, open, disabled, focusSearch }: { focusSearch?: boolean; ids: string[]; owned: string[]; open: (id: string) => void; disabled: boolean }) {
  const { theme: t, prefs, shelf } = useLibrary();
  const layout = useWindowLayout();
  const l = labels[prefs.language], copy = shelfCopy[prefs.language];
  const [query, setQuery] = useState('');
  const [genre, setGenre] = useState('');
  const { genres, selected, ranked, results, filtering } = discover(ids, titles, catalog, query, genre);
  const ink = { color: t.color }, muted = { color: t.muted };
  const highlights = ranked.length ? ranked : ids;
  return <View>
    <View style={[s.search, { backgroundColor: t.card, borderColor: t.line }]}>
      <View style={[s.lens, { borderColor: t.muted }]}><View style={[s.handle, { backgroundColor: t.muted }]} /></View>
      <TextInput autoFocus={focusSearch} accessibilityLabel={l.search} placeholder={l.search} placeholderTextColor={t.muted}
        value={query} onChangeText={setQuery} autoCorrect={false} autoCapitalize="none" returnKeyType="search" style={[s.input, ink]} />
      {!!query && <Pressable accessibilityRole="button" accessibilityLabel={l.clear} onPress={() => setQuery('')} style={s.clear}><Text style={[ink, s.heading]}>×</Text></Pressable>}
    </View>
    {!filtering && <>
      <View style={s.header}>
        <Text accessibilityRole="header" style={[s.heading, ink]}>{ranked.length ? l.popular : l.browse}</Text>
        <Text style={[s.meta, muted]}>{ranked.length ? l.week : l.pending}</Text>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.rail}>
        {highlights.slice(0, 10).map(id => {
          const title = titles[id];
          return <Pressable key={id} disabled={disabled} accessibilityRole="button" onPress={() => open(id)}
            style={({ pressed }) => [{ width: layout.columns ? 206 : layout.compact ? 138 : 158 }, pressed && s.pressed]}>
            <View style={[s.poster, { backgroundColor: title.color }]}>
              {artwork[catalog[id].image] && <Image source={artwork[catalog[id].image]} style={StyleSheet.absoluteFill} />}
              {!!title.rank && <Text style={s.rank}>{title.rank}</Text>}
            </View>
            <Text numberOfLines={1} style={[s.name, ink]}>{title.name}</Text>
            <Text numberOfLines={1} style={[s.meta, muted]}>{catalog[id].genre}{owned.includes(id) && ' · ' + l.purchased}</Text>
          </Pressable>;
        })}
      </ScrollView>
    </>}
    <View style={s.header}>
      <Text accessibilityRole="header" style={[s.heading, ink]}>{filtering ? l.results : l.stories}  <Text style={[s.count, muted]}>{results.length}</Text></Text>
    </View>
    {genres.length > 1 && <ScrollView horizontal keyboardShouldPersistTaps="handled" showsHorizontalScrollIndicator={false} contentContainerStyle={s.filters}>
      {['', ...genres].map(value => <Pressable key={value} accessibilityRole="button" accessibilityState={{ selected: value === selected }}
        onPress={() => setGenre(value)} style={[s.chip, { borderColor: value === selected ? t.color : t.line, backgroundColor: value === selected ? t.color : t.page }]}>
        <Text style={[s.meta, { color: value === selected ? t.page : t.color }]}>{value || l.all}</Text>
      </Pressable>)}
    </ScrollView>}
    {!results.length && <View style={s.empty}>
      <Text style={muted}>{l.empty}</Text>
      <Pressable accessibilityRole="button" onPress={() => { setQuery(''); setGenre(''); }} style={[s.chip, { borderColor: t.line }]}><Text style={ink}>{l.reset}</Text></Pressable>
    </View>}
    <View style={layout.columns && s.grid}>
      {results.map(id => {
        const title = titles[id];
        const purchased = owned.includes(id);
        const progress = shelf[id];
        const preview = !progress ? copy.sample : access(id, progress, false) === 'preview' ? copy.resumePreview : copy.unlock;
        return <View key={id} style={[s.item, { borderColor: t.line }, layout.columns && { width: '48%' }]}>
          <StorySummary id={id} label={title.name + ' ' + (purchased ? l.purchased : l.detail)} disabled={disabled} onPress={() => open(id)} />
          {purchased ? <Text style={[s.meta, muted]}>{l.purchased}</Text> : <View style={s.actions}>
            <Pressable accessibilityRole="button" disabled={disabled} onPress={() => open(id)}
              style={[s.preview, { borderColor: t.line }]}>
              <Text style={[s.meta, ink]}>{preview}</Text>
            </Pressable>
            <BuyButton id={id} compact />
          </View>}
        </View>;
      })}
    </View>
  </View>;
}

const s = StyleSheet.create({
  search: { flexDirection: 'row', alignItems: 'center', borderRadius: 14, borderWidth: 1, paddingLeft: 17, gap: 13 },
  lens: { width: 15, height: 15, borderRadius: 8, borderWidth: 1.7, marginBottom: 3 },
  handle: { position: 'absolute', width: 7, height: 2, left: 10, top: 12, transform: [{ rotate: '45deg' }] },
  input: { flex: 1, minHeight: 48, fontSize: 15, paddingVertical: 10 },
  clear: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', justifyContent: 'space-between', marginTop: 26, marginBottom: 14 },
  heading: { fontSize: 21, fontWeight: '700', letterSpacing: -.6 },
  count: { fontSize: 16 }, meta: { fontSize: 13, lineHeight: 19 },
  rail: { gap: 13, paddingBottom: 4 },
  poster: { width: '100%', aspectRatio: 1.08, borderRadius: 12, overflow: 'hidden', marginBottom: 8 },
  rank: { position: 'absolute', bottom: 0, left: 0, color: '#fff', backgroundColor: '#111b', fontSize: 27, fontWeight: '800', paddingHorizontal: 11, paddingVertical: 3, borderTopRightRadius: 12 },
  name: { fontSize: 17, fontWeight: '700', lineHeight: 24 },
  filters: { gap: 7, paddingBottom: 12 },
  chip: { paddingHorizontal: 15, minHeight: 40, justifyContent: 'center', borderRadius: 22, borderWidth: 1 },
  empty: { paddingVertical: 46, gap: 16, alignItems: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  item: { gap: 12, paddingVertical: 17, borderTopWidth: StyleSheet.hairlineWidth },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  preview: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', minHeight: 44, paddingHorizontal: 12, borderWidth: 1, borderRadius: 10 }, pressed: { opacity: .75 },
});
