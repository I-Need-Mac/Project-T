import { useState } from 'react';
import { router } from 'expo-router';
import { testReader } from './test-reader';
import { Image, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useWindowLayout } from './use-window-layout';
import { artwork } from './media';
import { useLibrary } from './library';
import { shelfCopy } from './shelf-copy';
import { catalog } from './access';
import { titles, type BookId } from './books';
import { supported, useStore } from './store';

const detailLabels = {
  ko: { list: '상점 목록', title: '스토리 구매', search: '검색', endings: (n: number) => '결말 ' + n + '개', rank: (n: number) => '주간 인기 ' + n + '위', intro: '작품 소개' },
  en: { list: 'Store', title: 'Buy story', search: 'Search', endings: (n: number) => n + ' endings', rank: (n: number) => 'Weekly #' + n, intro: 'About this story' },
  ja: { list: 'ストア', title: '作品購入', search: '検索', endings: (n: number) => '結末 ' + n + '種類', rank: (n: number) => '週間人気 ' + n + '位', intro: '作品紹介' },
};

export function Restore() {
  const { theme: t, prefs } = useLibrary();
  const copy = shelfCopy[prefs.language];
  const { restore, busy, message } = useStore();
  return <View style={s.center}>
    {supported && <Pressable disabled={busy} accessibilityRole="button" style={s.restore} onPress={restore}>
      <Text style={[s.link, { color: t.color }]}>{busy ? copy.checking : copy.restore}</Text>
    </Pressable>}
    {!!message && <Text accessibilityLiveRegion="polite" style={[s.note, { color: t.muted }]}>{copy.messages[message]}</Text>}
  </View>;
}

export function BuyButton({ id, compact = false }: { id: BookId; compact?: boolean }) {
  const { prefs } = useLibrary();
  const copy = shelfCopy[prefs.language];
  const { canBuy, prices, busy, buy, refresh, awaiting, owned } = useStore();
  const price = prices[id];
  const pending = awaiting.includes(id);
  const web = Platform.OS === 'web';
  const [showDownload, setShowDownload] = useState(false);
  if (owned.includes(id)) return null;
  const disabled = !web && (!supported || busy || pending);
  const label = web ? copy.appBuy : pending ? copy.waiting : busy ? copy.checking :
    !supported ? copy.appBuy : !canBuy ? copy.retryStore : !price ? copy.refresh : copy.buy + '  ·  ' + price;
  const purchase = () => {
    if (web) {
      setShowDownload(true);
      window.location.href = 'projectt://book/' + encodeURIComponent(id);
    } else if (canBuy && price) buy(id);
    else refresh();
  };
  return <>
  <Pressable accessibilityRole="button" accessibilityLabel={titles[id].name + ' ' + label}
    disabled={disabled} onPress={purchase}
    style={({ pressed }) => [s.button, compact && s.compact, { backgroundColor: titles[id].color, opacity: disabled ? .55 : pressed ? .8 : 1 }]}>
    <Text style={[s.light, compact && { fontSize: 14 }]}>{label}</Text>
  </Pressable>
  {compact && showDownload && <DownloadLink />}
  </>;
}

function DownloadLink() {
  const { theme: t, prefs } = useLibrary();
  return <Pressable accessibilityRole="link" style={s.restore}
    onPress={() => void Linking.openURL('https://munjangsai-reader.vercel.app/download')}>
    <Text style={[s.link, { textAlign: 'center', color: t.color }]}>{shelfCopy[prefs.language].getApp} ↗</Text>
  </Pressable>;
}

export function Offer({ id, preview, resume }: { id: BookId; preview?: () => void; resume?: boolean }) {
  const { theme: t, prefs } = useLibrary();
  const copy = shelfCopy[prefs.language];
  const { canBuy, priceFailed, prices, busy, awaiting } = useStore();
  const { color } = titles[id];
  const price = prices[id];
  const pending = awaiting.includes(id);
  return <View style={{ gap: 9 }}>
    <BuyButton id={id} />
    {preview && <Pressable accessibilityRole="button" onPress={preview} style={[s.button, { borderColor: t.dark ? t.line : color, borderWidth: 1 }]}>
      <Text style={[s.light, { color: t.dark ? t.color : color }]}>{resume ? copy.continueSample : copy.trySample}</Text>
    </Pressable>}
    {Platform.OS === 'web' && <DownloadLink />}
    <Text style={[s.note, { color: t.muted }]}>{testReader ? copy.testHint : supported && !canBuy ? copy.previewOnly :
        supported && !price && !pending && !busy ? (priceFailed ? copy.messages.failed : copy.priceMissing) : copy.purchaseHint}</Text>
    <Restore />
  </View>;
}

export function Introduction({ id, preview, saved, resume }: {
  id: BookId; preview?: () => void; saved: boolean; resume: boolean;
}) {
  const { theme: t, prefs } = useLibrary();
  const copy = shelfCopy[prefs.language];
  const layout = useWindowLayout();
  const info = catalog[id], title = titles[id];
  const l = detailLabels[prefs.language];
  const shop = (focus: boolean) => router.dismissTo({ pathname: '/', params: { tab: 'shop', search: focus ? String(Date.now()) : '' } });
  return <SafeAreaView style={{ flex: 1, backgroundColor: t.page }}>
    <View style={[s.row, { paddingHorizontal: layout.gutter, borderColor: t.line, borderBottomWidth: StyleSheet.hairlineWidth }]}>
      <Pressable accessibilityRole="button" onPress={() => shop(false)} style={s.nav}>
        <Text style={[s.link, { color: t.color }]}>‹ {l.list}</Text>
      </Pressable>
      <Text accessibilityRole="header" style={{ color: t.color, fontWeight: '700', fontSize: 17 }}>{l.title}</Text>
      <Pressable accessibilityRole="button" onPress={() => shop(true)} style={[s.nav, { alignItems: 'flex-end' }]}>
        <Text style={[s.link, { color: t.color }]}>{l.search}</Text>
      </Pressable>
    </View>
    <ScrollView contentContainerStyle={[s.page, { paddingHorizontal: layout.gutter, maxWidth: layout.columns ? layout.shelfWidth : 560 }]}>
      <View style={layout.columns && s.spread}>
      <Image source={artwork[info.image]} resizeMode="contain" style={layout.columns ? { width: '44%', height: Math.min(420, layout.imageHeight) } : s.art} accessibilityLabel={copy.illustration(title.name)} />
      <View style={layout.columns && { flex: 1 }}>
      <Text style={[s.name, { color: t.dark ? t.color : title.color }]}>{title.name}</Text>
      <Pressable accessibilityRole="link" disabled={!title.author} style={{ paddingVertical: 10 }}
        onPress={() => title.author && router.push({ pathname: '/author/[id]', params: { id: title.author.slug } })}>
        <Text style={{ color: t.muted }}>{copy.byline(title.author?.display_name)}{title.author ? ' ›' : ''}</Text>
      </Pressable>
      <View style={s.facts}>
        {[info.genre, l.endings(info.endingCount), ...(title.rank ? [l.rank(title.rank)] : [])].map(fact =>
          <Text key={fact} style={[s.fact, { color: t.color, backgroundColor: t.panel }]}>{fact}</Text>)}
      </View>
      <Text style={[s.hook, { color: t.color }]} accessibilityRole="header">{info.hook}</Text>
      <Text style={[s.link, { color: t.color, marginTop: 20 }]}>{l.intro}</Text>
      <Text style={[s.intro, { color: t.color }]}>{info.intro}</Text>
      {saved && <Text style={[s.saved, { color: t.dark ? t.color : title.color }]}>{copy.saved}</Text>}
      <Offer id={id} preview={preview} resume={resume} />
      </View>
      </View>
    </ScrollView>
  </SafeAreaView>;
}

const s = StyleSheet.create({
  page: { width: '100%', maxWidth: 560, alignSelf: 'center', paddingHorizontal: 24, paddingBottom: 30 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  nav: { flex: 1, minHeight: 52, justifyContent: 'center' },
  facts: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 4 },
  fact: { borderRadius: 7, paddingHorizontal: 10, paddingVertical: 6, fontSize: 13, fontWeight: '600' },
  spread: { flexDirection: 'row', alignItems: 'center', gap: 28, marginTop: 16 },
  art: { width: '100%', height: 190, marginVertical: 15 },
  name: { fontFamily: Platform.OS === 'android' ? 'serif' : 'Georgia', fontSize: 27, fontWeight: 'bold' },
  hook: { color: '#282320', fontSize: 21, fontWeight: '700', lineHeight: 30, letterSpacing: -.7, marginTop: 10 },
  intro: { color: '#50473e', fontSize: 16, lineHeight: 25, marginTop: 6, marginBottom: 24 },
  saved: { marginBottom: 18, fontSize: 15, lineHeight: 23 },
  button: { minHeight: 52, borderRadius: 10, alignItems: 'center', justifyContent: 'center', padding: 12 },
  compact: { flexGrow: 1, minHeight: 44, paddingVertical: 9, paddingHorizontal: 14, maxWidth: '100%' },
  light: { textAlign: 'center', fontSize: 16, fontWeight: '700', color: 'white' },
  note: { textAlign: 'center', fontSize: 13, lineHeight: 20, color: '#70665d' },
  center: { alignItems: 'center' },
  restore: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 6 },
  link: { color: '#56473c', fontWeight: '600', fontSize: 15 },
});
