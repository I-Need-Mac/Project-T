import { BackButton } from './reader-icons';
import { type AudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import Slider from '@react-native-community/slider';
import { StatusBar } from 'expo-status-bar';
import { useSound, musicKeys, musicTitle } from './sound';
import { defaults, papers, readingSpeeds } from './preferences';
import { useEffect, useState, type ReactNode } from 'react';
import { Modal, Switch, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { TypedText } from './typed-text';
import { useLibrary } from './library';

export function Sheet({ title, close, back, full, standalone, overlay, children }: {
  title: string; close: () => void; back?: () => void; full?: boolean; standalone?: boolean; overlay?: ReactNode; children: ReactNode;
}) {
  const { theme: t } = useLibrary();
  return <Modal transparent animationType="fade" onRequestClose={back ?? close}>
    {standalone ? children : full ? <SafeAreaView style={{ flex: 1, backgroundColor: t.page }} accessibilityViewIsModal>
      <StatusBar style={t.dark ? 'light' : 'dark'} />
      <View style={[s.heading, styles.width]}>
        {back && <BackButton onPress={back} label="메뉴로 돌아가기" style={s.back} />}
        <Text accessibilityRole="header" style={[s.title, { color: t.color }]}>{title}</Text>
        <Pressable accessibilityRole="button" onPress={close} style={s.close}><Text style={{ color: t.color, fontSize: 16, fontWeight: '600' }}>완료</Text></Pressable>
      </View>
      {children}
    </SafeAreaView> : <View style={s.shade} accessibilityElementsHidden={!!overlay} importantForAccessibility={overlay ? 'no-hide-descendants' : 'auto'}>
      <Pressable style={StyleSheet.absoluteFill} onPress={close} accessible={false} />
      <SafeAreaView edges={['bottom']} style={[s.sheet, { backgroundColor: t.page }]} accessibilityViewIsModal>
        <View style={[s.grip, { backgroundColor: t.line }]} />
        <View style={s.heading}>
          {back && <BackButton onPress={back} label="메뉴로 돌아가기" style={s.back} />}
          <Text accessibilityRole="header" style={[s.title, { color: t.color }]}>{title}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="닫기" onPress={close} style={s.close}>
            <Text style={[s.closeText, { color: t.muted }]}>닫기</Text>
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

const sample = '딱. 새소리가 뚝 끊겼다. 커튼 자락도 그대로 멈춰 있다.';
const tabs = ['화면', '읽기', '사운드'];

function playbackTime(seconds: number) {
  const time = Math.max(0, Math.floor(seconds));
  return Math.floor(time / 60) + ':' + String(time % 60).padStart(2, '0');
}

// Subscribe only while the sound tab is visible, never on every line of prose.
function MusicProgress({ player }: { player: AudioPlayer }) {
  const { theme: t } = useLibrary();
  const status = useAudioPlayerStatus(player);
  const label = status.error || status.playbackState === 'failed' ? '재생 오류'
    : !status.isLoaded ? '불러오는 중' : !status.playing ? '일시 정지'
    : status.loop ? '반복 재생 중' : '재생 중';
  return <Text style={{ color: t.muted, fontVariant: ['tabular-nums'] }}>
    {label}　{playbackTime(status.currentTime)} / {playbackTime(status.duration)}
  </Text>;
}

export function ReadingSettings() {
  const { prefs: p, theme: t, configure, speed } = useLibrary();
  const { play, setPreview, reading, musicPlayer } = useSound();
  const [song, setSong] = useState(0);
  const [tab, setTab] = useState(0);
  const [replay, setReplay] = useState(0);
  const [reset, setReset] = useState(false);
  const accent = t.dark ? '#efb9d6' : '#693753';
  const ink = { color: t.color };
  const note = { color: t.muted, lineHeight: 21, fontSize: 14 };
  const card = [styles.card, { backgroundColor: t.card, borderColor: t.line }];
  useEffect(() => {
    setPreview(tab === 2 && !reading ? musicKeys[song] ?? null : null);
    return () => setPreview(null);
  }, [tab, setPreview, reading, song]);

  function button(label: string, press: () => void, disabled = false, name = label) {
    return <Pressable accessibilityRole="button" accessibilityLabel={name} accessibilityState={{ disabled }}
      disabled={disabled} onPress={press} style={({ pressed }) => [styles.button,
        { backgroundColor: t.panel, opacity: disabled ? .4 : pressed ? .65 : 1 }]}>
      <Text style={[styles.label, ink]}>{label}</Text>
    </Pressable>;
  }
  function group(labels: string[], selected: number, select: (index: number) => void, navigation = false) {
    return <View style={[styles.group, { backgroundColor: t.panel }]}>
      {labels.map((label, i) => <Pressable key={label} accessibilityRole={navigation ? 'tab' : 'radio'}
        accessibilityState={navigation ? { selected: selected === i } : { checked: selected === i }}
        onPress={() => select(i)} style={[styles.option, selected === i && { backgroundColor: accent }]}>
        <Text style={{ color: selected === i ? t.page : t.color, fontWeight: selected === i ? '700' : '400', fontSize: 15 }}>{label}</Text>
      </Pressable>)}
    </View>;
  }
  function toggle(label: string, key: 'music' | 'effects' | 'illustrations' | 'motion' | 'follow' | 'bold') {
    return <View style={styles.row}>
      <Text style={[styles.label, ink]}>{label}</Text>
      <Switch accessibilityLabel={label} value={p[key]} trackColor={{ true: accent, false: t.line }}
        onValueChange={value => configure({ [key]: value })} />
    </View>;
  }
  function volume(label: string, key: 'musicLevel' | 'effectsLevel', enabled: boolean) {
    return <View style={[styles.row, !enabled && { opacity: .5 }]}>
      <Slider style={{ flex: 1, height: 44 }} accessibilityLabel={label + ' 음량'} disabled={!enabled}
        value={p[key]} minimumValue={0} maximumValue={100} step={1} minimumTrackTintColor={accent}
        maximumTrackTintColor={t.line} thumbTintColor={accent} onValueChange={v => configure({ [key]: Math.round(v) })} />
      <Text style={[note, { minWidth: 46, textAlign: 'right' }]}>{p[key]}%</Text>
    </View>;
  }
  return <View style={[styles.width, { flex: 1 }]}>
    <View style={{ paddingHorizontal: 20, paddingBottom: 12 }}>
      {group(tabs, tab, i => { setTab(i); setReset(false); }, true)}
    </View>
    <ScrollView key={tab} contentContainerStyle={styles.content}>
      {tab !== 2 && <View style={[card, { backgroundColor: t.page }]}>
        <View style={styles.row}>
          <Text style={note}>본문 미리보기</Text>
          {tab === 1 && button('다시 보기', () => setReplay(n => n + 1))}
        </View>
        {tab === 0 ? <Text style={t.prose}>{sample}</Text> :
          <TypedText key={speed.id + replay} style={[t.prose, { minHeight: t.prose.lineHeight * 2 }]} interval={speed.ms} text={sample} />}
      </View>}
      {tab === 0 && <>
        <View style={card}>
          <Text style={[styles.label, ink]}>배경색</Text>
          <View style={styles.row}>
            {papers.map((paper, i) => <Pressable key={paper.name} accessibilityRole="radio" accessibilityState={{ checked: i === p.paper }}
              accessibilityLabel={paper.name} onPress={() => configure({ paper: i })} style={styles.swatch}>
              <View style={[styles.tile, { backgroundColor: paper.page, borderColor: i === p.paper ? accent : t.line, borderWidth: i === p.paper ? 3 : 1 }]}>
                <Text style={{ color: paper.inks[p.ink], fontSize: 19 }}>가</Text>
              </View>
              <Text style={[note, i === p.paper && { color: accent, fontWeight: '700' }]}>{paper.name}</Text>
            </Pressable>)}
          </View>
          <Text style={[styles.label, ink]}>글자색</Text>
          <View style={styles.row}>
            {['기본', '갈색', '푸른색'].map((name, i) => <Pressable key={name} accessibilityRole="radio" accessibilityState={{ checked: p.ink === i }}
              style={[styles.option, { backgroundColor: t.page, borderColor: p.ink === i ? accent : t.line, borderWidth: p.ink === i ? 2 : 1 }]}
              onPress={() => configure({ ink: i })}><Text style={{ color: t.inks[i], fontWeight: '700' }}>{name}</Text></Pressable>)}
          </View>
        </View>
        <View style={card}>
          <View style={styles.row}>
            <Text style={[styles.label, ink, { flex: 1 }]}>글자 크기</Text>
            {button('−', () => configure({ size: p.size - 1 }), p.size <= 14, '글자 작게')}
            <Text style={[ink, styles.label]}>{p.size}</Text>
            {button('＋', () => configure({ size: p.size + 1 }), p.size >= 28, '글자 크게')}
          </View>
          <Text style={[styles.label, ink]}>줄 간격</Text>
          {group(['좁게', '보통', '넓게'], p.spacing, spacing => configure({ spacing }))}
          {toggle('굵은 글씨', 'bold')}
        </View>
      </>}
      {tab === 1 && <>
        <View style={card}>
          <Text style={[styles.label, ink]}>타이핑 속도</Text>
          {group(readingSpeeds.map(x => x.label), readingSpeeds.indexOf(speed), i => {
            configure({ speed: readingSpeeds[i].id });
            setReplay(n => n + 1);
          })}
        </View>
        <View style={card}>
          {toggle('삽화 표시', 'illustrations')}
          {toggle('타이핑에 맞춰 자동 스크롤', 'follow')}
          {toggle('선택지 애니메이션', 'motion')}
        </View>
      </>}
      {tab === 2 && <>
        <View style={card}>
          {toggle('배경음악', 'music')}
          {volume('배경음악', 'musicLevel', p.music)}
          {!!musicKeys.length && <Text style={note}>{reading ? '현재 챕터' : '미리 듣기'} · {musicTitle(reading ?? musicKeys[song])}</Text>}
          {!!musicKeys.length && !reading && <View style={styles.row}>
            {button('이전 곡', () => setSong(i => (i + musicKeys.length - 1) % musicKeys.length), !p.music)}
            {button('다음 곡', () => setSong(i => (i + 1) % musicKeys.length), !p.music)}
          </View>}
          {!p.music || !p.musicLevel ? <Text style={note}>{p.music ? '배경음악 음량이 0%예요.' : '배경음악 꺼짐'}</Text>
            : musicPlayer && <MusicProgress key={musicPlayer.id} player={musicPlayer} />}
        </View>
        <View style={card}>
          {toggle('효과음', 'effects')}
          {volume('효과음', 'effectsLevel', p.effects)}
          <Text style={note}>효과음 미리 듣기</Text>
          <View style={styles.row}>
            {button('선택지', () => play('choice'), !p.effects || !p.effectsLevel)}
            {button('소지품', () => play('inventory'), !p.effects || !p.effectsLevel)}
          </View>
        </View>
      </>}
      <Text style={[note, { textAlign: 'center' }]}>모든 스토리에 적용되며 자동으로 저장돼요.</Text>
      {reset ? <View style={card}>
        <Text style={ink}>모든 설정을 기본값으로 되돌릴까요? 읽던 위치와 결말 기록은 유지돼요.</Text>
        <View style={styles.row}>
          {button('취소', () => setReset(false))}
          {button('초기화', () => { configure(defaults); setReset(false); })}
        </View>
      </View> : button('설정 초기화', () => setReset(true))}
    </ScrollView>
  </View>;
}

const styles = StyleSheet.create({
  width: { width: '100%', maxWidth: 640, alignSelf: 'center' },
  content: { paddingHorizontal: 20, paddingBottom: 32, gap: 14 },
  card: { padding: 16, gap: 12, borderRadius: 16, borderWidth: StyleSheet.hairlineWidth },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, minHeight: 34 },
  button: { minHeight: 44, minWidth: 44, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center', borderRadius: 10, flexGrow: 1, maxWidth: '100%' },
  label: { fontSize: 16, fontWeight: '600' },
  group: { flexDirection: 'row', padding: 4, borderRadius: 13 },
  option: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 44, borderRadius: 10 },
  swatch: { flex: 1, gap: 5, alignItems: 'center' },
  tile: { width: '100%', height: 48, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
});
