import { UiText } from './ui-text';
import Constants from 'expo-constants';
import * as Clipboard from 'expo-clipboard';
import { supported, useStore } from './store';
import { shelfCopy, type StoreMessage } from './shelf-copy';
import { bookIds } from './books';
import { languages, type StoryLanguage } from './locale';
import { settingsCopy } from './settings-copy';
import { BackButton } from './reader-icons';
import { type AudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import Slider from '@react-native-community/slider';
import { StatusBar } from 'expo-status-bar';
import { useSound, musicKeys, musicTitle } from './sound';
import { defaults, papers, readingSpeeds } from './preferences';
import { useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, Alert, Linking, Modal, Switch, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { TypedText } from './typed-text';
import { useLibrary } from './library';

export function Sheet({ title, close, back, full, standalone, overlay, children }: {
  title: string; close: () => void; back?: () => void; full?: boolean; standalone?: boolean; overlay?: ReactNode; children: ReactNode;
}) {
  const { theme: t, prefs } = useLibrary();
  const ui = settingsCopy[prefs.language];
  return <Modal transparent animationType="fade" onRequestClose={back ?? close}>
    {standalone ? children : full ? <SafeAreaView style={{ flex: 1, backgroundColor: t.page }} accessibilityViewIsModal>
      <StatusBar style={t.dark ? 'light' : 'dark'} />
      <View style={[s.heading, styles.width]}>
        {back && <BackButton onPress={back} label={ui.menu} style={s.back} />}
        <Text accessibilityRole="header" style={[s.title, { color: t.color }]}>{title}</Text>
        <Pressable accessibilityRole="button" onPress={close} style={s.close}><Text style={{ color: t.color, fontSize: 16, fontWeight: '600' }}>{ui.done}</Text></Pressable>
      </View>
      {children}
    </SafeAreaView> : <View style={s.shade} accessibilityElementsHidden={!!overlay} importantForAccessibility={overlay ? 'no-hide-descendants' : 'auto'}>
      <Pressable style={StyleSheet.absoluteFill} onPress={close} accessible={false} />
      <SafeAreaView edges={['bottom']} style={[s.sheet, { backgroundColor: t.page }]} accessibilityViewIsModal>
        <View style={[s.grip, { backgroundColor: t.line }]} />
        <View style={s.heading}>
          {back && <BackButton onPress={back} label={ui.menu} style={s.back} />}
          <Text accessibilityRole="header" style={[s.title, { color: t.color }]}>{title}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel={ui.close} onPress={close} style={s.close}>
            <Text style={[s.closeText, { color: t.muted }]}>{ui.close}</Text>
          </Pressable>
        </View>
        <ScrollView key={title} contentContainerStyle={s.body}>{children}</ScrollView>
      </SafeAreaView>
    </View>}
    {overlay}
  </Modal>;
}

const s = StyleSheet.create({
  shade: { flex: 1, backgroundColor: '#241d1a70', justifyContent: 'flex-end' },
  sheet: { width: '100%', maxWidth: 640, alignSelf: 'center', maxHeight: '85%', backgroundColor: '#faf7f1',
    borderTopLeftRadius: 24, borderTopRightRadius: 24 },
  grip: { height: 4, width: 36, borderRadius: 2, backgroundColor: '#d6cdbf', alignSelf: 'center', marginTop: 12 },
  heading: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 24, paddingVertical: 8 },
  title: { flex: 1, fontSize: 21, fontWeight: '700', color: '#332921' },
  close: { minWidth: 48, minHeight: 44, alignItems: 'flex-end', justifyContent: 'center' },
  closeText: { fontSize: 15, color: '#66564b' },
  back: { marginLeft: -14 },
  body: { paddingHorizontal: 24, paddingBottom: 24 },
});

function playbackTime(seconds: number) {
  const time = Math.max(0, Math.floor(seconds));
  return Math.floor(time / 60) + ':' + String(time % 60).padStart(2, '0');
}

// Subscribe only while the sound tab is visible, never on every line of prose.
function MusicProgress({ player }: { player: AudioPlayer }) {
  const { theme: t, prefs } = useLibrary();
  const ui = settingsCopy[prefs.language];
  const status = useAudioPlayerStatus(player);
  const label = status.error || status.playbackState === 'failed' ? ui.audioError
    : !status.isLoaded ? ui.loading : !status.playing ? ui.paused
    : status.loop ? ui.loop : ui.playing;
  return <Text style={{ color: t.muted, fontVariant: ['tabular-nums'] }}>
    {label}　{playbackTime(status.currentTime)} / {playbackTime(status.duration)}
  </Text>;
}

const locales = Object.keys(languages) as StoryLanguage[];

const accountLabels = {
  ko: { title: '계정번호', copy: '복사', copied: '복사됨' },
  ja: { title: 'アカウント番号', copy: 'コピー', copied: 'コピー済み' },
  en: { title: 'Account number', copy: 'Copy', copied: 'Copied' },
};

export function ReadingSettings({ main = false }: { main?: boolean }) {
  const { prefs: p, theme: t, configure, speed } = useLibrary();
  const ui = settingsCopy[p.language];
  const { tester, busy, restore } = useStore();
  const storeCopy = shelfCopy[p.language];
  const [restoreResult, setRestoreResult] = useState<StoreMessage | 'restoring'>('');
  const restoring = restoreResult === 'restoring';
  const restoreDisabled = restoring || busy || !bookIds.length;
  const account = accountLabels[p.language];
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);
  async function copyNumber() {
    if (!tester) return;
    try {
      if (await Clipboard.setStringAsync(tester.id)) setCopied(true);
    } catch { /* The selectable text still works when clipboard access fails. */ }
  }
  const { sample, tabs } = ui;
  const { play, setPreview, reading, musicPlayer } = useSound();
  const [song, setSong] = useState(0);
  const [tab, setTab] = useState(0);
  const help = main && tab === tabs.length;
  const [replay, setReplay] = useState(0);
  const [reset, setReset] = useState(false);
  const accent = t.dark ? '#efb9d6' : '#693753';
  const ink = { color: t.color };
  const note = { color: t.muted, lineHeight: p.language === 'ko' ? 21 : 20, fontSize: 14 };
  const card = [styles.card, { backgroundColor: t.card, borderColor: t.line }];
  useEffect(() => {
    setPreview(tab === 2 && !reading ? musicKeys[song] ?? null : null);
    return () => setPreview(null);
  }, [tab, setPreview, reading, song]);

  function button(label: string, press: () => void, disabled = false, name = label, compact = false) {
    return <Pressable accessibilityRole="button" accessibilityLabel={name} accessibilityState={{ disabled }}
      disabled={disabled} onPress={press} style={({ pressed }) => [styles.button, compact && { flexGrow: 0, paddingHorizontal: 8 },
        { backgroundColor: t.panel, opacity: disabled ? .4 : pressed ? .65 : 1 }]}>
      <UiText style={[styles.label, ink, { textAlign: 'center' }]}>{label}</UiText>
    </Pressable>;
  }
  function group(labels: string[], selected: number, select: (index: number) => void, navigation = false) {
    return <View style={[styles.group, { backgroundColor: t.panel }]}>
      {labels.map((label, i) => <Pressable key={label} accessibilityRole={navigation ? 'tab' : 'radio'}
        accessibilityState={navigation ? { selected: selected === i } : { checked: selected === i }}
        onPress={() => select(i)} style={[styles.option, selected === i && { backgroundColor: accent }]}>
        <UiText style={{ color: selected === i ? t.page : t.color, fontWeight: selected === i ? '700' : '400', fontSize: 15, textAlign: 'center' }} numberOfLines={1} adjustsFontSizeToFit>{label}</UiText>
      </Pressable>)}
    </View>;
  }
  function toggle(label: string, key: 'music' | 'effects' | 'illustrations' | 'motion' | 'follow' | 'bold') {
    return <View style={styles.row}>
      <UiText style={[styles.label, ink]}>{label}</UiText>
      <Switch accessibilityLabel={label} value={p[key]} trackColor={{ true: accent, false: t.line }}
        onValueChange={value => configure({ [key]: value })} />
    </View>;
  }
  function volume(label: string, key: 'musicLevel' | 'effectsLevel') {
    return <View style={styles.row}>
      <Slider style={{ flex: 1, height: 44 }} accessibilityLabel={label}
        value={p[key]} minimumValue={0} maximumValue={100} step={1} minimumTrackTintColor={accent}
        maximumTrackTintColor={t.line} thumbTintColor={accent} onValueChange={v => configure({ [key]: Math.round(v) })} />
      <Text style={[note, { minWidth: 46, textAlign: 'right' }]}>{p[key]}%</Text>
    </View>;
  }
  return <View style={[styles.width, { flex: 1 }]}>
    <View style={{ paddingHorizontal: 20, paddingBottom: 12 }}>
      {group(main ? [...tabs, ui.help] : tabs, tab, i => { setTab(i); setReset(false); }, true)}
    </View>
    <ScrollView keyboardShouldPersistTaps="handled" key={tab} contentContainerStyle={styles.content}>
      {main && tab === 0 && <View style={card}>
        <Text style={[styles.label, ink]}>{ui.language}</Text>
        {group(locales.map(lang => languages[lang]), locales.indexOf(p.language), i => {
          if (locales[i] !== p.language) configure({ language: locales[i] });
        })}
        <UiText style={note}>{ui.languageHint}</UiText>
      </View>}
      {tab < 2 && <View style={[card, { backgroundColor: t.page }]}>
        <View style={styles.row}>
          <Text style={note}>{ui.textPreview}</Text>
          {tab === 1 && button(ui.replay, () => setReplay(n => n + 1))}
        </View>
        {tab === 0 ? <UiText style={t.prose}>{sample}</UiText> :
          <TypedText key={p.language + speed.id + replay} style={[t.prose, { minHeight: t.prose.lineHeight * 2 }]} interval={speed.ms} text={sample} />}
      </View>}
      {tab === 0 && <>
        <View style={card}>
          <Text style={[styles.label, ink]}>{ui.background}</Text>
          <View style={[styles.row, { gap: 5 }]}>
            {papers.map((paper, i) => <Pressable key={paper.name} accessibilityRole="radio" accessibilityState={{ checked: i === p.paper }}
              accessibilityLabel={ui.paper[i]} onPress={() => configure({ paper: i })} style={styles.swatch}>
              <View style={[styles.tile, { backgroundColor: paper.page, borderColor: i === p.paper ? accent : t.line, borderWidth: i === p.paper ? 3 : 1 }]}>
                <Text style={{ color: paper.inks[p.ink], fontSize: 19 }}>{ui.glyph}</Text>
              </View>
              <Text numberOfLines={1} adjustsFontSizeToFit style={[note, { fontSize: 13 }, i === p.paper && { color: accent, fontWeight: '700' }]}>{ui.paper[i]}</Text>
            </Pressable>)}
          </View>
          <Text style={[styles.label, ink]}>{ui.textColor}</Text>
          <View style={styles.row}>
            {ui.inks.map((name, i) => <Pressable key={name} accessibilityRole="radio" accessibilityState={{ checked: p.ink === i }}
              style={[styles.option, { backgroundColor: t.page, borderColor: p.ink === i ? accent : t.line, borderWidth: p.ink === i ? 2 : 1 }]}
              onPress={() => configure({ ink: i })}><Text style={{ color: t.inks[i], fontWeight: '700' }}>{name}</Text></Pressable>)}
          </View>
        </View>
        <View style={card}>
          <View style={[styles.row, { flexWrap: 'wrap' }]}>
            <Text style={[styles.label, ink]}>{ui.size}</Text>
            <View style={styles.row}>
              {button('−', () => configure({ size: p.size - 1 }), p.size <= 14, ui.smaller, true)}
              <Text style={[ink, styles.label]}>{p.size}</Text>
              {button('＋', () => configure({ size: p.size + 1 }), p.size >= 28, ui.larger, true)}
            </View>
          </View>
          <Text style={[styles.label, ink]}>{ui.spacing}</Text>
          {group(ui.gaps, p.spacing, spacing => configure({ spacing }))}
          {toggle(ui.bold, 'bold')}
        </View>
      </>}
      {tab === 1 && <>
        <View style={card}>
          <Text style={[styles.label, ink]}>{ui.typing}</Text>
          {group(ui.speeds, readingSpeeds.indexOf(speed), i => {
            configure({ speed: readingSpeeds[i].id });
            setReplay(n => n + 1);
          })}
        </View>
        <View style={card}>
          {toggle(ui.illustrations, 'illustrations')}
          {toggle(ui.follow, 'follow')}
          {toggle(ui.motion, 'motion')}
        </View>
      </>}
      {tab === 2 && <>
        <View style={card}>
          {toggle(ui.music, 'music')}
          {p.music && volume(ui.musicVolume, 'musicLevel')}
          {p.music && !!musicKeys.length && <Text style={note}>{reading ? ui.chapter : ui.preview} · {musicTitle(reading ?? musicKeys[song])}</Text>}
          {p.music && !!musicKeys.length && !reading && <View style={styles.row}>
            {button(ui.prev, () => setSong(i => (i + musicKeys.length - 1) % musicKeys.length))}
            {button(ui.next, () => setSong(i => (i + 1) % musicKeys.length))}
          </View>}
          {p.music && (!p.musicLevel ? <UiText style={note}>{ui.silent}</UiText>
            : musicPlayer && <MusicProgress key={musicPlayer.id} player={musicPlayer} />)}
        </View>
        <View style={card}>
          {toggle(ui.effects, 'effects')}
          {p.effects && <>
            {volume(ui.effectsVolume, 'effectsLevel')}
            <Text style={note}>{ui.previewEffects}</Text>
            <View style={styles.row}>
              {button(ui.choice, () => play('choice'), !p.effectsLevel)}
              {button(ui.inventory, () => play('inventory'), !p.effectsLevel)}
            </View>
          </>}
        </View>
      </>}
      {!help && <View style={styles.footer}>
        <UiText style={[note, styles.autosave]}>{ui.autosave}</UiText>
        {reset ? <View style={card}>
          <UiText style={[ink, { lineHeight: 22 }]}>{ui.confirmReset}</UiText>
          <View style={styles.row}>
            {button(ui.cancel, () => setReset(false))}
            {button(ui.reset, () => { configure({ ...defaults, legacyReaderName: p.legacyReaderName, language: p.language }); setReset(false); })}
          </View>
        </View> : <Pressable accessibilityRole="button" style={styles.copy} onPress={() => setReset(true)}>
          <Text style={note}>{ui.resetSettings}</Text>
        </Pressable>}
      </View>}
      {help && <>
        {supported && <>
          <Text accessibilityRole="header" style={[styles.section, { color: t.muted }]}>{ui.purchases}</Text>
          <View style={[card, styles.list]}>
            <Pressable accessibilityRole="button" accessibilityLabel={storeCopy.restore}
              accessibilityState={{ busy: restoring, disabled: restoreDisabled }} disabled={restoreDisabled}
              onPress={() => { setRestoreResult('restoring'); restore(setRestoreResult); }}
              style={({ pressed }) => [styles.listRow, { opacity: pressed || (restoreDisabled && !restoring) ? .55 : 1 }]}>
              <UiText style={[styles.label, { color: accent }]}>{restoring ? storeCopy.checking : storeCopy.restore}</UiText>
              {restoring && <ActivityIndicator color={accent} />}
            </Pressable>
          </View>
          <View style={styles.helpText}>
            {!!restoreResult && restoreResult !== 'restoring' && <UiText accessibilityLiveRegion="polite"
              style={[note, { color: t.color, fontWeight: '600' }]}>{storeCopy.messages[restoreResult]}</UiText>}
            <UiText style={note}>{bookIds.length ? ui.restoreHint : storeCopy.loadFailed}</UiText>
          </View>
        </>}
        <View style={[card, styles.list]}>
          {(['support', 'privacy'] as const).map(path => {
            const url = 'https://munjangsai-reader.vercel.app/' + path;
            return <Pressable key={path} accessibilityRole="link"
              style={({ pressed }) => [styles.listRow, pressed && { opacity: .55 },
                path === 'privacy' && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: t.line }]}
              onPress={() => Linking.openURL(url).catch(() => Alert.alert(ui[path], url))}>
              <UiText style={[styles.label, ink]}>{ui[path]}</UiText>
              <Text accessible={false} style={note}>↗</Text>
            </Pressable>;
          })}
        </View>
        <View style={styles.footer}>
          {tester && <View style={[styles.accountRow, { paddingHorizontal: 12 }]}>
            <View style={{ flexShrink: 1 }}>
              <Text style={[styles.accountText, { color: t.muted }]}>{account.title}</Text>
              <Text selectable style={[styles.accountText, ink]}>{tester.id}</Text>
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel={account.title + ' ' + account.copy}
              onPress={copyNumber} style={styles.copy}>
              <Text style={[note, { color: accent }]}>{copied ? account.copied : account.copy}</Text>
            </Pressable>
          </View>}
          {Constants.expoConfig?.version && <Text selectable style={[styles.accountText, { color: t.muted, textAlign: 'center' }]}>
            {ui.appVersion} {Constants.expoConfig.version}
          </Text>}
        </View>
      </>}
    </ScrollView>
  </View>;
}

const styles = StyleSheet.create({
  section: { marginTop: 6, marginHorizontal: 12, fontSize: 14, lineHeight: 20, fontWeight: '600' },
  list: { paddingVertical: 0, gap: 0 },
  listRow: { minHeight: 52, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  helpText: { paddingHorizontal: 12, gap: 8, marginBottom: 10 },
  footer: { gap: 4 },
  autosave: { textAlign: 'center', fontSize: 13, lineHeight: 19 },
  accountRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 10 },
  accountText: { fontSize: 12, lineHeight: 18, fontVariant: ['tabular-nums'], flexShrink: 1 },
  copy: { minHeight: 44, minWidth: 44, alignItems: 'center', justifyContent: 'center' },
  width: { width: '100%', maxWidth: 640, alignSelf: 'center' },
  content: { paddingHorizontal: 20, paddingBottom: 6, gap: 12 },
  card: { padding: 16, gap: 12, borderRadius: 16, borderWidth: StyleSheet.hairlineWidth },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, minHeight: 34 },
  button: { minHeight: 44, minWidth: 44, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center', borderRadius: 10, flexGrow: 1, maxWidth: '100%' },
  label: { fontSize: 16, lineHeight: 22, fontWeight: '600', flexShrink: 1 },
  group: { flexDirection: 'row', padding: 4, borderRadius: 13 },
  option: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 44, borderRadius: 10 },
  swatch: { flex: 1, gap: 5, alignItems: 'center' },
  tile: { width: '100%', height: 48, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
});
