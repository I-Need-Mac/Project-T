import { UiText } from '../story/ui-text';
import { shelfCopy } from '../story/shelf-copy';
import { testIds, testReader } from '../story/test-reader';
import { downloadState, hasInstalledPack, needsPack, useDownloads } from '../story/downloads';
import { DownloadProgress } from '../story/download-progress';
import { readerCopy } from '../story/reader-copy';
import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StorySummary } from '../story/story-summary';
import { bookIds, books, titles, type BookId } from '../story/books';
import { useLibrary } from '../story/library';
import { useMemo, useState } from 'react';
import { ReadingSettings, Sheet } from '../story/reading-settings';
import { useWindowLayout } from '../story/use-window-layout';
import { StoreNotice } from '../story/offer';
import { useStore } from '../story/store';
import { Storefront } from '../story/storefront';
import { shelfPercent } from '../story/engine';
import { splitShelf } from '../story/discovery';

export default function Shelf() {
  const layout = useWindowLayout();
  const [settings, setSettings] = useState(false);
  const { shelf, ready, issue, theme, prefs } = useLibrary();
  const copy = shelfCopy[prefs.language];
  const s = useMemo(() => shelfStyles(theme), [theme]);
  const { owned, downloadTests, busy } = useStore();
  const downloads = useDownloads();
  const [code, setCode] = useState('');
  const canDownload = ready && !busy && /^[a-f0-9]{32}$/.test(code.trim());
  const missing = testReader ? testIds.filter(needsPack).length : 0;
  const { tab: selected, search } = useLocalSearchParams<{ tab?: string; search?: string }>();
  const setSelected = (tab: 'mine' | 'shop') => router.setParams({ tab, search: '' });
  const sections = splitShelf(testReader ? bookIds.filter(id => testIds.includes(id)) : bookIds, owned);
  const tab = selected === 'mine' || selected === 'shop' ? selected : (sections.mine.length ? 'mine' : 'shop');
  const ids = sections[tab];
  const page = [s.page, { paddingHorizontal: layout.gutter, maxWidth: layout.columns ? layout.shelfWidth : 640 }];
  function open(id: BookId, preview = false) {
    if (!ready) return;
    router.push({ pathname: '/book/[id]', params: preview ? { id, preview: '1' } : { id } });
  }
  return <SafeAreaView style={s.safe}>
    <View style={page}>
      <View style={s.mast}><Text numberOfLines={1} adjustsFontSizeToFit style={s.brand}>{copy.brand}</Text>
        <Pressable
          disabled={!ready} accessibilityRole="button" accessibilityLabel={copy.settings} onPress={() => setSettings(true)} style={s.settings}>
          <Text style={s.action}>{copy.settings}</Text>
        </Pressable>
      </View>
      <View style={s.tabs}>
        {(['mine', 'shop'] as const).map(key => <Pressable key={key} accessibilityRole="tab"
          accessibilityState={{ selected: key === tab }} onPress={() => setSelected(key)}
          style={[s.tab, key === tab && s.active]}>
          <Text style={[s.tabText, key === tab && s.ink]}>{copy[key]}{'\u00a0\u00a0'}{sections[key].length}</Text>
        </Pressable>)}
      </View>
    </View>
    <StoreNotice />
    <ScrollView key={tab + (search || '')} automaticallyAdjustKeyboardInsets keyboardDismissMode="on-drag"
      keyboardShouldPersistTaps="handled" contentContainerStyle={[...page, { paddingBottom: 32 }]}>
      {issue ? <Text accessibilityRole="alert" style={s.error}>{issue}</Text> : null}
      {!ready ? <Text style={s.caption}>{copy.loading}</Text> : !ids.length ? <View style={s.empty}>
        <UiText style={s.emptyTitle}>{sections.shop.length ? copy.emptyLibrary : copy.loadFailed}</UiText>
        {!!sections.shop.length && <Pressable accessibilityRole="button" onPress={() => setSelected('shop')} style={s.browse}>
          <UiText style={{ color: theme.page, fontWeight: '600' }}>{copy.browse}</UiText>
        </Pressable>}
      </View> : tab === 'shop' ? <Storefront key={prefs.language} ids={ids} owned={owned} focusSearch={!!search} open={open} disabled={testReader && busy} /> :
      <View style={layout.columns && s.grid}>
      {ids.map(id => {
        const title = titles[id], progress = shelf[id];
        const download = downloadState(downloads, id, true);
        const label = readerCopy[prefs.language].downloadingFull;
        const action = !download?.playable && download?.status === 'loading' ? copy.downloading
          : needsPack(id) && !testReader && !download?.playable
            ? download?.status === 'error' ? hasInstalledPack(id) ? copy.previous : copy.retry : copy.download
          : !progress || progress.excerpt ? copy.start : books[id]?.endings[progress.run.node] ? copy.ending : copy.resume;
        const percent = download?.status === 'loading' || (needsPack(id) && !download?.playable && !hasInstalledPack(id))
          ? undefined : shelfPercent(books[id], progress);
        const reading = percent === undefined ? undefined : copy.readPercent(percent);
        const accent = theme.dark ? theme.color : title.color;
        const status = download?.status === 'loading' ? ' ' + label + (download.percent === undefined ? '' : ' ' + download.percent + '%') : '';
        return <View key={id} style={[s.item, layout.columns && { width: '48%' }]}>
          <StorySummary id={id} showHook={!progress} disabled={testReader && busy} onPress={() => open(id)}
            label={[title.name, title.author?.display_name, reading, action + status].filter(Boolean).join(' ')}>
            {download?.status === 'loading' ? <DownloadProgress label={label} percent={download.percent} /> :
              <View style={s.read}>
                <Text style={[s.action, { color: accent }]}>{action}{'\u00a0›'}</Text>
                {percent !== undefined && <>
                  <View style={s.track}>
                    <View style={{ width: `${percent}%`, height: '100%', backgroundColor: accent }} />
                  </View>
                  <Text style={s.caption}>{reading}</Text>
                </>}
              </View>}
          </StorySummary>
        </View>;
      })}
      </View>}
      {testReader && tab === 'shop' && <View style={{ gap: 10, paddingVertical: 18 }}>
        <Text style={s.action}>{copy.testShelf} {owned.length} / {testIds.length}</Text>
        {sections.shop.map(id => {
          const download = downloadState(downloads, id, true);
          return download?.status === 'loading' && <DownloadProgress key={id} label={titles[id].name + ' · ' + copy.downloading} percent={download.percent} />;
        })}
        {!!missing && <>
          <TextInput accessibilityLabel={copy.testCode} placeholder={copy.pasteCode} placeholderTextColor={theme.muted}
            autoCapitalize="none" autoCorrect={false} secureTextEntry editable={!busy} value={code}
            onChangeText={setCode} style={{ color: theme.color, borderColor: theme.line, borderWidth: 1, padding: 14, borderRadius: 10 }} />
          {missing > 1 && <View style={{ flexDirection: 'row', gap: 8 }}>
            {testIds.filter(needsPack).map(id =>
              <Pressable key={id} accessibilityRole="button" disabled={!canDownload}
                accessibilityLabel={copy.downloadOnly(titles[id].name)}
                onPress={() => { void downloadTests(code.trim(), id); setCode(''); }}
                style={{ flex: 1, paddingVertical: 12, alignItems: 'center', borderWidth: 1, borderColor: theme.line, borderRadius: 10, opacity: canDownload ? 1 : .5 }}>
                <Text style={s.action}>{titles[id].name} ↓</Text>
              </Pressable>)}
          </View>}
          <Pressable accessibilityRole="button" disabled={!canDownload}
            style={[s.browse, { opacity: !canDownload ? .5 : 1 }]}
            onPress={() => { void downloadTests(code.trim()); setCode(''); }}>
            <Text style={{ color: theme.page, textAlign: 'center' }}>{busy ? copy.downloadingFull : missing === 1 ? copy.downloadTitle(titles[testIds.find(needsPack)!].name) : copy.downloadAll(missing)}</Text>
          </Pressable>
        </>}
      </View>}
    </ScrollView>
    {settings && <Sheet full title={copy.settings} close={() => setSettings(false)}><ReadingSettings main /></Sheet>}
  </SafeAreaView>;
}
const shelfStyles = (t: ReturnType<typeof useLibrary>['theme']) => StyleSheet.create({
  safe: { flex: 1, backgroundColor: t.page }, page: { width: '100%', maxWidth: 640, alignSelf: 'center', paddingHorizontal: 24 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  mast: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 6, borderBottomWidth: 1, borderColor: t.line },
  settings: { minWidth: 44, alignItems: 'flex-end', minHeight: 44, justifyContent: 'center', paddingLeft: 12 },
  brand: { flex: 1, ...t.title, fontSize: 26, lineHeight: 36, color: t.color, letterSpacing: t.title.letterSpacing * 2 }, caption: { color: t.muted, fontSize: 12 },
  tabs: { flexDirection: 'row', marginBottom: 10 },
  tab: { flex: 1, alignItems: 'center', minHeight: 46, justifyContent: 'center', paddingVertical: 8, borderBottomWidth: 2, borderColor: t.line },
  active: { borderColor: t.color }, tabText: { textAlign: 'center', color: t.muted, fontSize: 15 }, ink: { fontWeight: '700', color: t.color },
  empty: { paddingVertical: 78, alignItems: 'center', gap: 22 }, emptyTitle: { fontSize: 18, color: t.color },
  browse: { padding: 16, backgroundColor: t.color, borderRadius: 10 },
  item: { paddingVertical: 17, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: t.line },
  read: { marginTop: 'auto', paddingTop: 4, flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  track: { flex: 1, minWidth: 32, height: 4, backgroundColor: t.line, borderRadius: 2, overflow: 'hidden' },
  action: { flexShrink: 1, color: t.color, fontSize: 14, fontWeight: '600' },
  error: { color: t.dark ? '#ffaba5' : '#9e332d', paddingVertical: 10 },
});
