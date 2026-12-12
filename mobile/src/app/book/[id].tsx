import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { memo, useCallback, useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, Easing, Image, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { artwork } from '../../data/artwork';
import { books, titles, type BookId } from '../../story/books';
import { choose, options, start, type Book, type Progress } from '../../story/engine';
import { readingSpeeds, useLibrary } from '../../story/library';

function Action({ label, onPress, disabled = false }: { label: string; onPress: () => void; disabled?: boolean }) {
  return <Pressable accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled}
    onPress={onPress} style={({ pressed }) => [s.action, disabled && s.locked, pressed && s.pressed]}>
    <Text style={s.actionText}>{label}</Text><Text style={s.arrow}>{disabled ? '–' : '›'}</Text>
  </Pressable>;
}

function Overlay({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  return <Modal transparent animationType="fade" onRequestClose={close}>
    <View style={s.shade}><SafeAreaView edges={['bottom']} style={s.sheet} accessibilityViewIsModal>
      <View style={s.sheetHeading}><Text accessibilityRole="header" style={s.sheetTitle}>{title}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="닫기" onPress={close} style={s.navButton}><Text style={s.navText}>닫기</Text></Pressable></View>
      <ScrollView contentContainerStyle={s.sheetScroll}>{children}</ScrollView>
    </SafeAreaView></View>
  </Modal>;
}

function Lines({ text, instant, finish, onLine, interval, paused }: {
  text: string; instant: boolean; interval: number; paused: boolean; finish: () => void; onLine: (bottom: number) => void;
}) {
  const top = useRef(0);
  const position = useRef(0);
  const [lines, setLines] = useState<{ y: number; height: number }[]>([]);
  const [done, setDone] = useState(false);
  const [phase] = useState(() => new Animated.Value(0));
  const immediate = instant || Platform.OS === 'web' || !text.trim();
  useEffect(() => {
    if (immediate || done) { finish(); return; }
    if (!lines.length || paused) return;
    const from = Math.min(position.current, lines.length + 1);
    phase.setValue(from);
    const motion = Animated.timing(phase, {
      toValue: lines.length + 1, duration: (lines.length + 1 - from) * interval,
      easing: Easing.linear, useNativeDriver: true,
    });
    let last = -1;
    const listener = phase.addListener(({ value }) => {
      position.current = value;
      const index = Math.min(lines.length - 1, Math.floor(value));
      if (index === last) return;
      last = index;
      onLine(top.current + lines[index].y + lines[index].height);
    });
    motion.start(({ finished }) => {
      if (finished) {
        const line = lines[lines.length - 1];
        onLine(top.current + line.y + line.height);
        setDone(true);
      }
    });
    return () => { phase.removeListener(listener); motion.stop(); };
  }, [done, finish, immediate, lines, phase, onLine, interval, paused]);
  return <View style={{ marginBottom: 18 }} onLayout={e => { top.current = e.nativeEvent.layout.y; }}>
    <Text style={s.prose} selectable={done || immediate} onTextLayout={event => {
      const next = event.nativeEvent.lines.map(({ y, height }) => ({ y, height }));
      setLines(prev => prev.length === next.length && prev.every((v, i) =>
        v.y === next[i].y && v.height === next[i].height) ? prev : next);
    }}>{text}</Text>
    {!done && !immediate && <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {lines.length === 0 ? <View style={[StyleSheet.absoluteFill, s.mask]} /> : lines.map((line, i) =>
        <Animated.View key={i} style={[s.mask, { position: 'absolute', left: 0, right: 0, top: line.y,
          height: line.height, opacity: phase.interpolate({ inputRange: [i, i + 0.8],
            outputRange: [1, 0], extrapolate: 'clamp' }) }]} />)}
    </View>}
  </View>;
}

function Choices({ choices, select, reduced, onOpen }: {
  choices: ReturnType<typeof options>; select: (id: string) => void; reduced: boolean; onOpen: () => void;
}) {
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [offset] = useState(() => new Animated.Value(reduced ? 0 : height));
  const [measured, setMeasured] = useState(0);
  const busy = useRef(false);
  useEffect(() => {
    if (!measured) return;
    onOpen();
    offset.setValue(reduced ? 0 : measured);
    const motion = Animated.timing(offset, { toValue: 0, duration: reduced ? 0 : 270,
      easing: Easing.bezier(.32, .72, 0, 1), useNativeDriver: true });
    motion.start();
    return () => motion.stop();
  }, [measured, offset, reduced, onOpen]);
  const commit = (id: string) => {
    if (busy.current) return;
    busy.current = true;
    if (reduced) { select(id); return; }
    Animated.timing(offset, { toValue: measured, duration: 155,
      easing: Easing.inOut(Easing.quad), useNativeDriver: true }).start(({ finished }) => {
      if (finished) select(id);
      else busy.current = false;
    });
  };
  return <Animated.View onLayout={e => setMeasured(e.nativeEvent.layout.height)}
    style={[s.choiceSheet, { maxHeight: height * .46, paddingBottom: Math.max(8, insets.bottom),
      transform: [{ translateY: offset }] }]}>
    <ScrollView bounces={false} contentContainerStyle={s.choiceList}>
      {choices.map(({ choice, enabled }) =>
        <Action key={choice.id} disabled={!enabled} label={choice.text} onPress={() => commit(choice.id)} />)}
    </ScrollView>
  </Animated.View>;
}

const PastScene = memo(function PastScene({ book, entry }: { book: Book; entry: Progress['run']['history'][number] }) {
  const scene = book.scenes[entry.node];
  const choice = scene.choices.find(option => option.id === entry.choice);
  return <View>
    {scene.image && <Image source={artwork[scene.image]} resizeMode="contain" style={s.illustration} accessibilityLabel="장면 삽화" />}
    <Text style={s.prose} selectable>{scene.text}</Text>
    <Text style={s.chosen}>{choice?.text}</Text>
  </View>;
});

function Passage({ id, book, progress }: { id: BookId; book: Book; progress: Progress }) {
  const { run } = progress, scene = book.scenes[run.node], ending = book.endings[run.node];
  const { change, issue, speed, setSpeed } = useLibrary();
  const [panel, setPanel] = useState<'bag' | 'restart' | 'settings' | null>(null);
  const page = run.node + '/' + run.turns;
  const [finishedPage, setFinishedPage] = useState('');
  const finish = useCallback(() => setFinishedPage(page), [page]);
  const [reduced, setReduced] = useState(false);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const content = scene?.text ?? ending?.text ?? '';
  useEffect(() => {
    let active = true;
    AccessibilityInfo.isReduceMotionEnabled().then(value => { if (active) setReduced(value); });
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => { active = false; sub.remove(); };
  }, []);
  const viewport = useRef({ height: 0, offset: 0 });
  const current = useRef({ page: '', top: 0, bottom: 0 });
  const manualPage = useRef('');
  const followLine = useCallback((lineBottom: number) => {
    const { height, offset } = viewport.current;
    if (manualPage.current === page || current.current.page !== page || height <= 0) return;
    const target = current.current.top + lineBottom + 32 - height;
    if (target > offset + 1) scroll.current?.scrollTo({ y: target, animated: true });
  }, [page]);
  const [viewportHeight, setViewportHeight] = useState(0);
  const [sceneHeight, setSceneHeight] = useState(0);
  const contentHeight = useRef(0);
  const pendingScroll = useRef<number | null>(null);
  const advancing = useRef(false);
  const alignScene = () => {
    const target = pendingScroll.current;
    const available = contentHeight.current - viewport.current.height;
    if (target === null || viewport.current.height <= 0 || available + 1 < target) return;
    scroll.current?.scrollTo({ y: target, animated: advancing.current && !reduced });
    pendingScroll.current = null;
    advancing.current = false;
  };
  const [readPage, setReadPage] = useState('');
  const checkVisible = () => {
    const { height, offset } = viewport.current;
    if (current.current.page === page && height > 0 && offset + height >= current.current.bottom - 4) {
      setReadPage(page);
    }
  };
  const [skipped, setSkipped] = useState('');
  const immediate = reduced || speed.ms === 0 || Boolean(ending) || skipped === page;
  const complete = immediate || finishedPage === page;
  const choicesOpen = complete && readPage === page && Boolean(scene);
  const keepLastLineVisible = useCallback(() => {
    const { height, offset } = viewport.current;
    if (current.current.page !== page || height <= 0) return;
    const target = current.current.bottom + 8 - height;
    if (target > offset + 1) scroll.current?.scrollTo({ y: target, animated: !reduced });
  }, [page, reduced]);
  const select = (choice: string) => {
    manualPage.current = '';
    advancing.current = true;
    setReadPage('');
    setFinishedPage('');
    change(id, p => p && p.run === run ? choose(book, p, choice) : p ?? progress);
  };
  const restart = () => { setPanel(null); setSkipped(''); change(id, p => start(book, p?.endings)); };
  const inventory = Object.entries(run.inventory).filter(([k,n]) => n > 0 && book.items[k].visible);
  const leave = () => router.canGoBack() ? router.back() : router.replace('/');
  return <SafeAreaView edges={['top', 'left', 'right']} style={s.safe}>
    <View style={s.header}>
      <Pressable onPress={leave} accessibilityRole="button" style={s.navButton}><Text style={s.navText}>‹  서재</Text></Pressable>
      <Text style={s.bookName}>{titles[id].name}</Text>
      <Pressable onPress={() => setPanel('settings')} accessibilityRole="button" style={s.navButton}><Text style={s.navText}>읽기 설정</Text></Pressable>
      <Pressable onPress={() => setPanel('bag')} accessibilityRole="button" style={s.navButton}><Text style={s.navText}>소지품</Text></Pressable>
    </View>
    <ScrollView style={{ flex: 1 }} ref={scroll} contentContainerStyle={s.paper}
      onLayout={e => {
        viewport.current.height = e.nativeEvent.layout.height;
        setViewportHeight(viewport.current.height);
        alignScene();
        if (choicesOpen) keepLastLineVisible();
        checkVisible();
      }}
      onContentSizeChange={(_, height) => { contentHeight.current = height; alignScene(); }}
      onScrollBeginDrag={() => { manualPage.current = page; }}
      onScroll={e => { viewport.current.offset = e.nativeEvent.contentOffset.y; checkVisible(); }} scrollEventThrottle={32}>
      {run.history.map((entry, i) => <PastScene key={i} entry={entry} book={book} />)}
      <View key={page} onLayout={e => {
        const { y, height } = e.nativeEvent.layout;
        const entered = current.current.page !== page;
        current.current = { page, top: y, bottom: y + height };
        setSceneHeight(height);
        if (entered) {
          pendingScroll.current = run.history.length ? Math.max(0, y - 12) : 0;
          alignScene();
        }
        checkVisible();
      }}>
      {issue ? <Text style={s.error}>{issue}</Text> : null}
      {scene?.image && <Image source={artwork[scene.image]} resizeMode="contain" style={s.illustration} accessibilityLabel="장면 삽화" />}
      {ending && <Text accessibilityRole="header" style={s.endTitle}>{ending.title}</Text>}
      <Lines key={page} text={content} instant={immediate || finishedPage === page} interval={speed.ms} paused={panel !== null} finish={finish} onLine={followLine} />
      {scene?.toast && complete ? <Text style={s.small}>{scene.toast}</Text> : null}
      </View>
      {ending && <View style={s.actions}>
        {progress.checkpoint && <Action label="마지막 선택으로" onPress={() => change(id, p => p?.checkpoint ? { ...p, run: p.checkpoint, checkpoint: null } : p ?? progress)} />}
        <Action label="처음부터 다시 읽기" onPress={restart} /><Action label="서재로" onPress={leave} /></View>}
      {run.history.length > 0 && <View pointerEvents="none"
        style={{ height: Math.max(0, viewportHeight - sceneHeight - 44 - 12) }} />}
    </ScrollView>
    {!complete && <SafeAreaView edges={['bottom']}><Pressable accessibilityRole="button"
      onPress={() => setSkipped(page)} style={s.skip}><Text style={s.link}>본문 바로 보기</Text></Pressable></SafeAreaView>}
    {choicesOpen && <Choices onOpen={keepLastLineVisible} key={page} choices={options(book, run)} select={select} reduced={reduced} />}
    {panel === 'settings' && <Overlay title="읽기 설정" close={() => setPanel(null)}>
      <Text style={s.item}>본문 표시 속도</Text>
      {readingSpeeds.map(option => <Pressable key={option.id} accessibilityRole="radio"
        accessibilityState={{ checked: speed.id === option.id }} style={s.action}
        onPress={() => setSpeed(option)}>
        <Text style={s.actionText}>{option.label}</Text>
        {speed.id === option.id && <Text style={s.arrow}>✓</Text>}
      </Pressable>)}
      <View style={s.settingsFooter}>
        <Text style={s.item}>발견한 결말  {progress.endings.length} / {Object.keys(book.endings).length}</Text>
        {progress.endings.map(k => <Text key={k} style={s.body}>{book.endings[k].title}</Text>)}
        <Action label="처음부터 다시 읽기" onPress={() => setPanel('restart')} />
      </View>
    </Overlay>}
    {panel === 'bag' && <Overlay title="소지품" close={() => setPanel(null)}>
      {inventory.length === 0 && <Text style={s.body}>아직 얻은 소지품이 없습니다.</Text>}
      {inventory.map(([k,n]) => <View key={k} style={s.entry}><Text style={s.item}>{book.items[k].name}  ×{n}</Text>
        <Text style={s.body}>{book.items[k].description}</Text></View>)}
    </Overlay>}
    {panel === 'restart' && <Overlay title="처음부터 다시 읽을까요?" close={() => setPanel(null)}>
      <Text style={s.body}>현재 진행은 첫 장면으로 돌아갑니다. 발견한 결말은 서재에 남습니다.</Text>
      <Action label="다시 읽기" onPress={restart} /><Action label="계속 읽기" onPress={() => setPanel(null)} />
    </Overlay>}
  </SafeAreaView>;
}

export default function Reader() {
  const params = useLocalSearchParams<{ id: string }>();
  const id = params.id;
  const valid = typeof id === 'string' && Object.hasOwn(books, id);
  const bookId = id as BookId;
  const { shelf, ready, change, issue } = useLibrary();
  const progress = valid ? shelf[bookId] : undefined;
  useEffect(() => {
    if (valid && ready && !progress) change(bookId, p => p ?? start(books[bookId]));
  }, [bookId, change, progress, ready, valid]);
  if (!valid) return <Redirect href="/" />;
  if (!progress) return <SafeAreaView style={s.safe}><Text style={s.body}>{issue || '책을 여는 중…'}</Text></SafeAreaView>;
  return <Passage key={bookId} id={bookId} book={books[bookId]} progress={progress} />;
}
const serif = Platform.select({ ios: 'Georgia', android: 'serif', default: 'Georgia' });
const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#faf7f1' }, header: { paddingHorizontal: 16, minHeight: 54, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 1, borderColor: '#d5cdbf' },
  navButton: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 6 }, navText: { fontSize: 15, color: '#55483f' }, bookName: { fontSize: 22, fontFamily: serif, fontWeight: 'bold', color: '#302723' },
  paper: { width: '100%', maxWidth: 640, alignSelf: 'center', padding: 22, paddingBottom: 44 }, small: { fontSize: 13, color: '#726656', lineHeight: 21 }, link: { fontSize: 14, color: '#665349' },
  illustration: { width: '100%', height: 225, marginBottom: 20, borderRadius: 6 }, prose: { fontSize: 18, lineHeight: 31, color: '#302a24' },
  chosen: { alignSelf: 'flex-start', marginVertical: 22, paddingLeft: 12, borderLeftWidth: 2,
    borderColor: '#b4967c', color: '#745b49', fontSize: 16, lineHeight: 24 },
  mask: { backgroundColor: '#faf7f1' },
  skip: { minHeight: 44, justifyContent: 'center', alignItems: 'flex-end', paddingHorizontal: 22 },
  choiceSheet: { backgroundColor: '#eee8de', borderTopLeftRadius: 22, borderTopRightRadius: 22,
    borderWidth: StyleSheet.hairlineWidth, borderColor: '#c7bdaf', overflow: 'hidden' },
  choiceList: { width: '100%', maxWidth: 640, alignSelf: 'center', paddingHorizontal: 16, paddingTop: 10, paddingBottom: 6 },
  actions: { gap: 8, marginTop: 10 }, action: { minHeight: 52, borderRadius: 7, borderWidth: 1, borderColor: '#ccc2b3', backgroundColor: '#fffdf8', paddingHorizontal: 16, paddingVertical: 13, flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 5 },
  actionText: { flex: 1, fontSize: 16, lineHeight: 24, color: '#362a25' }, arrow: { fontSize: 21, color: '#81635a' }, locked: { opacity: .44 }, pressed: { backgroundColor: '#eae3d8' },
  endTitle: { fontSize: 30, fontWeight: '800', lineHeight: 40, marginBottom: 20, color: '#613a51' },
  shade: { flex: 1, backgroundColor: '#241d1aa8', justifyContent: 'flex-end' }, sheet: { maxHeight: '82%', backgroundColor: '#fffaf2', borderTopLeftRadius: 18, borderTopRightRadius: 18 },
  sheetHeading: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 24, paddingTop: 13 },
  sheetTitle: { fontSize: 22, fontWeight: '700', color: '#332921' }, sheetScroll: { paddingHorizontal: 24, paddingBottom: 26, paddingTop: 12 },
  item: { fontSize: 16, fontWeight: '700', color: '#45372f', marginBottom: 4 }, body: { fontSize: 16, lineHeight: 25, color: '#574b40' },
  entry: { paddingVertical: 10, borderBottomWidth: 1, borderColor: '#e4dacc' }, settingsFooter: { marginTop: 22 }, error: { color: '#a33a31' },
});
