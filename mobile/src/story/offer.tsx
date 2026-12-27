import { UiText } from './ui-text';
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
import { bookIds, titles, type BookId } from './books';
import { supported, useStore } from './store';

const detailLabels = {
  ko: { list: '상점 목록', title: '작품 상세', search: '검색', endings: (n: number) => '결말 ' + n + '개', rank: (n: number) => '주간 인기 ' + n + '위', intro: '작품 소개' },
  en: { list: 'Store', title: 'Story details', search: 'Search', endings: (n: number) => n + ' endings', rank: (n: number) => 'Weekly #' + n, intro: 'About this story' },
  ja: { list: 'ストア', title: '作品詳細', search: '検索', endings: (n: number) => '結末 ' + n + '種類', rank: (n: number) => '週間人気 ' + n + '位', intro: '作品紹介' },
};

export function StoreNotice() {
  const { theme: t, prefs } = useLibrary();
  const { message } = useStore();
  if (!message || (Platform.OS === 'web' && message === 'unavailable')) return null;
  return <UiText accessibilityLiveRegion="polite" style={[s.note, { color: t.muted, paddingHorizontal: 16, paddingBottom: 6 }]}>
    {shelfCopy[prefs.language].messages[message]}
  </UiText>;
}

export function BuyButton({ id, compact = false, secondary = false }: { id: BookId; compact?: boolean; secondary?: boolean }) {
  const { prefs, theme } = useLibrary();
  const copy = shelfCopy[prefs.language];
  const { canBuy, prices, busy, buy, refresh, awaiting, owned } = useStore();
  const price = prices[id];
  const pending = awaiting.includes(id);
  const web = Platform.OS === 'web';
  if (owned.includes(id) || (compact && (!supported || !price || !canBuy))) return null;
  const disabled = !web && (!supported || busy || pending);
  const label = web ? copy.appBuy : pending ? copy.waiting : busy ? copy.checking :
    !supported ? copy.appBuy : !canBuy ? copy.retryStore : !price ? copy.refresh : copy.buy + '\u00a0·\u00a0' + price;
  const purchase = () => {
    if (web) {
      window.location.href = 'projectt://book/' + encodeURIComponent(id);
    } else if (canBuy && price) buy(id);
    else refresh();
  };
  return <Pressable accessibilityRole="button" accessibilityLabel={titles[id].name + ' ' + label}
    disabled={disabled} onPress={purchase}
    style={({ pressed }) => [s.button, compact && s.compact, secondary && s.secondary, { backgroundColor: secondary ? undefined : titles[id].color, opacity: disabled ? .55 : pressed ? .8 : 1 }]}>
    <UiText style={[s.light, secondary && { color: theme.muted, fontSize: 14, fontWeight: '500', textDecorationLine: 'underline' }, compact && { fontSize: 14 }]}>{label}</UiText>
  </Pressable>;
}

function DownloadLink() {
  const { theme: t, prefs } = useLibrary();
  return <Pressable accessibilityRole="link" style={s.textButton}
    onPress={() => void Linking.openURL('https://munjangsai-reader.vercel.app/download')}>
    <Text style={[s.link, { textAlign: 'center', color: t.color }]}>{shelfCopy[prefs.language].getApp} ↗</Text>
  </Pressable>;
}

export function Offer({ id, preview, resume }: { id: BookId; preview?: () => void; resume?: boolean }) {
  const { theme: t, prefs } = useLibrary();
  const copy = shelfCopy[prefs.language];
  const { canBuy, priceFailed, prices, busy, awaiting, message } = useStore();
  const { color } = titles[id];
  const price = prices[id];
  const pending = awaiting.includes(id);
  const hint = testReader ? copy.testHint : supported && !canBuy ? copy.previewOnly :
    supported && !price && !pending && !busy ? (priceFailed ? copy.messages.failed : copy.priceMissing) : copy.purchaseHint;
  const web = Platform.OS === 'web';
  const previewFirst = !!preview && (web || !supported || !canBuy || !price || pending);
  const sample = preview && <Pressable accessibilityRole="button" onPress={preview}
    style={[s.button, previewFirst && { backgroundColor: color }]}>
    <Text style={[s.light, !previewFirst && { color: t.dark ? t.color : color, fontWeight: '500' }]}>{resume ? copy.continueSample : copy.trySample}</Text>
  </Pressable>;
  return <View style={{ gap: 4 }}>
    {previewFirst && sample}
    <View style={web && preview && s.webLinks}>
      <BuyButton id={id} secondary={previewFirst} />
      {web && <DownloadLink />}
    </View>
    {!previewFirst && sample}
    {(!message || (web && message === 'unavailable')) && <UiText style={[s.note, { color: t.muted, marginTop: 6 }]}>{hint}</UiText>}
    <StoreNotice />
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
  const [expanded, setExpanded] = useState(false);
  const single = bookIds.length === 1;
  const shop = (focus: boolean) => router.dismissTo({ pathname: '/', params: { tab: 'shop', search: focus ? String(Date.now()) : '' } });
  return <SafeAreaView style={{ flex: 1, backgroundColor: t.page }}>
    <View style={[s.row, { paddingHorizontal: layout.gutter, borderColor: t.line, borderBottomWidth: StyleSheet.hairlineWidth }]}>
      <Pressable accessibilityRole="button" onPress={() => shop(false)} style={s.nav}>
        <Text style={[s.link, { color: t.color }]}>‹ {l.list}</Text>
      </Pressable>
      <Text accessibilityRole="header" style={{ color: t.color, fontWeight: '700', fontSize: 17 }}>{l.title}</Text>
      {single ? <View style={s.nav} /> : <Pressable accessibilityRole="button" onPress={() => shop(true)} style={[s.nav, { alignItems: 'flex-end' }]}>
        <Text style={[s.link, { color: t.color }]}>{l.search}</Text>
      </Pressable>}
    </View>
    <ScrollView contentContainerStyle={[s.page, { paddingHorizontal: layout.gutter, maxWidth: layout.columns ? layout.shelfWidth : 560 }]}>
      <View style={layout.columns && s.spread}>
      <Image source={artwork[info.image]} resizeMode="contain" style={layout.columns ? { width: '44%', height: Math.min(420, layout.imageHeight) } : s.art} accessibilityLabel={copy.illustration(title.name)} />
      <View style={layout.columns && { flex: 1 }}>
      <Text style={[s.name, t.title, { color: t.dark ? t.color : title.color }]}>{title.name}</Text>
      <View style={s.facts}>
        {title.author && <Pressable accessibilityRole="link" style={s.textButton}
          onPress={() => title.author && router.push({ pathname: '/author/[id]', params: { id: title.author.slug } })}>
          <Text style={{ color: t.color }}>{title.author.display_name} ›</Text>
        </Pressable>}
        <Text style={{ color: t.muted, fontSize: 14 }}>{[info.genre, l.endings(info.endingCount), !single && title.rank && l.rank(title.rank)].filter(Boolean).join('  ·  ')}</Text>
      </View>
      <Text style={[s.hook, { color: t.color }]} accessibilityRole="header">{info.hook}</Text>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded }} onPress={() => setExpanded(!expanded)}
        style={{ minHeight: 44, justifyContent: 'center', marginBottom: 6 }}>
        <Text style={[s.link, { color: t.muted }]}>{l.intro}{'\u00a0'}{expanded ? '−' : '＋'}</Text>
      </Pressable>
      {expanded && <Text style={[s.intro, { color: t.color }]}>{info.intro}</Text>}
      {saved && <UiText style={[s.saved, { color: t.dark ? t.color : title.color }]}>{copy.saved}</UiText>}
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
  facts: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, minHeight: 36, alignItems: 'center' },
  spread: { flexDirection: 'row', alignItems: 'center', gap: 28, marginTop: 16 },
  art: { width: '60%', maxWidth: 220, aspectRatio: 1, alignSelf: 'center', borderRadius: 14, marginVertical: 18 },
  name: { fontSize: 27, lineHeight: 37 },
  hook: { color: '#282320', fontSize: 21, fontWeight: '700', lineHeight: 30, letterSpacing: -.7, marginTop: 10 },
  intro: { color: '#50473e', fontSize: 16, lineHeight: 25, marginTop: 6, marginBottom: 24 },
  saved: { marginBottom: 18, fontSize: 15, lineHeight: 23 },
  button: { minHeight: 52, borderRadius: 10, alignItems: 'center', justifyContent: 'center', padding: 12 },
  secondary: { minHeight: 44, paddingVertical: 8 },
  compact: { minHeight: 44, paddingVertical: 9, paddingHorizontal: 14, maxWidth: '100%' },
  light: { textAlign: 'center', fontSize: 16, fontWeight: '700', color: 'white' },
  note: { textAlign: 'center', fontSize: 13, lineHeight: 20, color: '#70665d' },
  webLinks: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', gap: 8 },
  textButton: { maxWidth: '100%', alignItems: 'center', minHeight: 44, justifyContent: 'center', paddingHorizontal: 6 },
  link: { color: '#56473c', fontWeight: '600', fontSize: 15 },
});
