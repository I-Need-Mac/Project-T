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
  ko: { purchased: '구매함', detail: '구매 상세', search: '제목, 작가, 장르 검색', clear: '검색어 지우기', popular: '주간 인기 순위', week: '최근 7일', browse: '스토리 둘러보기', pending: '순위 집계 중', all: '전체', stories: '전체 스토리', results: '검색 결과', empty: '조건에 맞는 스토리가 없어요.', reset: '전체 보기' },
  en: { purchased: 'Purchased', detail: 'View offer', search: 'Title, author or genre', clear: 'Clear search', popular: 'Weekly rankings', week: 'Last 7 days', browse: 'Discover', pending: 'Rankings pending', all: 'All', stories: 'All stories', results: 'Results', empty: 'No matching stories.', reset: 'Show all' },
  ja: { purchased: '購入済み', detail: '購入詳細', search: 'タイトル・作者・ジャンルで検索', clear: '検索をクリア', popular: '週間人気ランキング', week: '直近7日間', browse: '作品を探す', pending: 'ランキング集計中', all: 'すべて', stories: 'すべての作品', results: '検索結果', empty: '該当する作品がありません。', reset: 'すべて表示' },
};

export function Storefront({ ids, owned, open, disabled, focusSearch }: { focusSearch?: boolean; ids: string[]; owned: string[]; open: (id: string, preview?: boolean) => void; disabled: boolean }) {
  const { theme: t, prefs, shelf, deferred } = useLibrary();
  const layout = useWindowLayout();
  const l = labels[prefs.language], copy = shelfCopy[prefs.language];
  const [railWidth, setRailWidth] = useState(0);
  const [query, setQuery] = useState('');
  const [genre, setGenre] = useState('');
  const { genres, selected, ranked, results, filtering, highlights } = discover(ids, titles, catalog, query, genre);
  const ink = { color: t.color }, muted = { color: t.muted };
  const searching = !!query.trim();
  const single = ids.length === 1 && !focusSearch && !query;
  const posterWidth = layout.columns ? 206 : layout.compact ? 138 : 158;
  const fit = highlights.length > 1 && highlights.length <= 3
    ? Math.floor((railWidth - 13 * (highlights.length - 1)) / highlights.length) : 0;
  return <View>
    {!single && <View style={[s.search, { backgroundColor: t.card, borderColor: t.line }]}>
      <View style={[s.lens, { borderColor: t.muted }]}><View style={[s.handle, { backgroundColor: t.muted }]} /></View>
      <TextInput autoFocus={focusSearch} accessibilityLabel={l.search} placeholder={l.search} placeholderTextColor={t.muted}
        value={query} onChangeText={setQuery} autoCorrect={false} autoCapitalize="none" returnKeyType="search" style={[s.input, ink]} />
      {!!query && <Pressable accessibilityRole="button" accessibilityLabel={l.clear} onPress={() => setQuery('')} style={s.clear}><Text style={[ink, s.heading]}>×</Text></Pressable>}
    </View>}
    {highlights.length > 0 && <>
      <View style={s.header}>
        <Text accessibilityRole="header" style={[s.heading, ink]}>{ranked.length ? l.popular : l.browse}</Text>
        <Text style={[s.meta, muted]}>{ranked.length ? l.week : l.pending}</Text>
      </View>
      <ScrollView horizontal onLayout={e => setRailWidth(e.nativeEvent.layout.width)} showsHorizontalScrollIndicator={false} contentContainerStyle={s.rail}>
        {highlights.map(id => {
          const title = titles[id];
          return <Pressable key={id} disabled={disabled} accessibilityRole="button" onPress={() => open(id)}
            style={({ pressed }) => [{ width: fit >= 102 ? Math.min(fit, posterWidth) : posterWidth }, pressed && s.pressed]}>
            <View style={[s.poster, { backgroundColor: title.color }]}>
              {artwork[catalog[id].image] && <Image source={artwork[catalog[id].image]} style={StyleSheet.absoluteFill} />}
              {!!title.rank && <Text style={s.rank}>{title.rank}</Text>}
            </View>
            <Text numberOfLines={1} style={[s.name, t.title, ink]}>{title.name}</Text>
            <Text numberOfLines={1} style={[s.meta, muted]}>{catalog[id].genre}{owned.includes(id) && ' · ' + l.purchased}</Text>
          </Pressable>;
        })}
      </ScrollView>
    </>}
    {!single && <View style={s.header}>
      <Text accessibilityRole="header" style={[s.heading, ink]}>{filtering ? l.results : l.stories}  <Text style={[s.count, muted]}>{results.length}</Text></Text>
    </View>}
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
    <View style={!single && layout.columns && s.grid}>
      {results.map(id => {
        const title = titles[id];
        const purchased = owned.includes(id);
        const progress = shelf[id];
        const canPreview = !progress ? !deferred.has(id) : access(id, progress, false) === 'preview';
        const preview = canPreview ? progress ? copy.resumePreview : copy.sample : copy.unlock;
        const buy = <BuyButton id={id} compact />;
        return <View key={id} style={single ? s.feature : [s.item, { borderColor: t.line }, layout.columns && { width: '48%' }]}>
          <StorySummary id={id} featured={single} compact={searching} label={title.name + ' ' + (purchased ? l.purchased : l.detail)} disabled={disabled} onPress={() => open(id)} />
          {purchased ? <Text style={[s.meta, muted, single && { textAlign: 'center' }]}>{l.purchased}</Text> : <View style={single ? s.featureActions : s.actions}>
            {single && buy}
            <Pressable accessibilityRole="button" accessibilityLabel={title.name + ' ' + preview}
              disabled={disabled} onPress={() => open(id, canPreview)}
              style={({ pressed }) => [s.preview, single && { alignItems: 'center', borderRadius: 10, borderWidth: 1, borderColor: t.line }, pressed && s.pressed]}>
              <Text style={{ fontSize: 14, fontWeight: '600', color: t.dark ? t.color : title.color }}>{preview}{!single && '  ›'}</Text>
            </Pressable>
            {!single && buy}
          </View>}
        </View>;
      })}
    </View>
  </View>;
}

const s = StyleSheet.create({
  search: { marginBottom: 12, flexDirection: 'row', alignItems: 'center', borderRadius: 14, borderWidth: 1, paddingLeft: 17, gap: 13 },
  lens: { width: 15, height: 15, borderRadius: 8, borderWidth: 1.7, marginBottom: 3 },
  handle: { position: 'absolute', width: 7, height: 2, left: 10, top: 12, transform: [{ rotate: '45deg' }] },
  input: { flex: 1, minHeight: 48, fontSize: 15, paddingVertical: 10 },
  clear: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', justifyContent: 'space-between', marginTop: 18, marginBottom: 12 },
  heading: { fontSize: 21, fontWeight: '700', letterSpacing: -.6 },
  count: { fontSize: 16 }, meta: { fontSize: 13, lineHeight: 19 },
  rail: { gap: 13, paddingBottom: 4 },
  poster: { width: '100%', aspectRatio: 1.08, borderRadius: 12, overflow: 'hidden', marginBottom: 8 },
  rank: { position: 'absolute', bottom: 0, left: 0, color: '#fff', backgroundColor: '#111b', fontSize: 22, fontWeight: '800', paddingHorizontal: 8, paddingVertical: 3, borderTopRightRadius: 12 },
  name: { fontSize: 17, lineHeight: 24 },
  filters: { gap: 7, paddingVertical: 10 },
  chip: { paddingHorizontal: 15, minHeight: 44, justifyContent: 'center', borderRadius: 22, borderWidth: 1 },
  empty: { paddingVertical: 46, gap: 16, alignItems: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  feature: { alignSelf: 'center', width: '100%', maxWidth: 420, paddingTop: 12, gap: 20 },
  featureActions: { gap: 10 },
  item: { gap: 4, paddingTop: 14, paddingBottom: 8, borderTopWidth: StyleSheet.hairlineWidth },
  actions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8 },
  preview: { justifyContent: 'center', minHeight: 44, paddingHorizontal: 4 }, pressed: { opacity: .75 },
});
