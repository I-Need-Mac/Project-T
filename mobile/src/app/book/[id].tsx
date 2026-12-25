import { signalTimeline } from '../../story/signal-timeline';
import { StoryInput } from '../../story/story-input';
import { defaultNames, inputPassage, storyRenderer } from '../../story/variables';
import { metric } from '../../story/metrics';
import { testReader } from '../../story/test-reader';
import { hasInstalledPack, installStory, needsPack, useStoryDownload } from '../../story/downloads';
import { DownloadProgress } from '../../story/download-progress';
import { StatusBar } from 'expo-status-bar';
import { chapterTrack, repeatEffect } from '../../story/chapter-audio';
import { useSound } from '../../story/sound';
import { Redirect, router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { createContext, useContext, memo, useMemo, useCallback, useEffect, useRef, useState, type ReactNode, type ComponentRef } from 'react';
import { AccessibilityInfo, Animated, Easing, Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { TypedText } from '../../story/typed-text';
import { cues, illustrationAt, reactToScene, sceneCue, sceneHelp, splitScene } from '../../story/pacing';
import { access, catalog } from '../../story/access';
import { useStore } from '../../story/store';
import { Introduction, Offer } from '../../story/offer';
import { artwork, artworkRatio } from '../../story/media';
import { bookIds as visibleIds, books, titles, type BookId } from '../../story/books';
import { ReaderToast } from '../../story/reader-toast';
import { useAcquisitionToast } from '../../story/acquisition-toast';
import { useWindowLayout } from '../../story/use-window-layout';
import { useReadingPosition } from '../../story/reading-position';
import { assignVariable, storyGlobals, historyScenes, readingMeter, rewindImportant, choose, choiceChanges, options, openFull, start, currencyBalances, visibleInventory, type Book, type Scene, type Progress } from '../../story/engine';
import { BackButton, InventoryIcon, MenuIcon } from '../../story/reader-icons';
import { StoryMenu, StoryConfirmDialog } from '../../story/story-menu';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { findCitation, latestDistance, notesKey, readNotes, type Citation, type Note } from '../../story/notes';
import { PassageContext, QuoteContext, QuoteText, type Target } from '../../story/quote-text';
import { Notebook } from '../../story/notebook';
import { ImageZoom, ItemDialog } from '../../story/item-detail';
import { ReadingSettings, Sheet } from '../../story/reading-settings';
import { useLibrary, useAppearance } from '../../story/library';
import { describeChanges, lockedChoiceReason, readerCopy } from '../../story/reader-copy';
import type { StoryLanguage } from '../../story/locale';

const bagClearance = 76;
const ReaderLanguage = createContext<StoryLanguage>('ko');

function Balance({ currency, header = false }: {
  currency: ReturnType<typeof currencyBalances>[number]; header?: boolean;
}) {
  const t = useAppearance();
  const size = header ? 25 : 32;
  const value = currency.amount.toLocaleString(useContext(ReaderLanguage));
  return <View accessible accessibilityLabel={currency.name + ' ' + value} style={s.balance}>
    {currency.image && <Image source={artwork[currency.image]} style={{ width: size, height: size }} />}
    <Text style={[s.amount, { color: t.color }]}>{value}</Text>
  </View>;
}

type ChoiceChanges = ReturnType<typeof choiceChanges>;

function Action({ label, onPress, disabled = false, reason, changes }: {
  label: string; onPress: () => void; disabled?: boolean; reason?: string; changes?: ChoiceChanges;
}) {
  const t = useAppearance();
  const language = useContext(ReaderLanguage);
  const description = reason ?? describeChanges(language, changes);
  return <Pressable accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled}
    accessibilityLabel={description ? label + ', ' + description : label}
    onPress={onPress} style={({ pressed }) => [s.action, { backgroundColor: t.card, borderColor: t.line }, disabled && { backgroundColor: t.panel }, pressed && s.pressed]}>
    <View style={{ flex: 1 }}>
      <Text style={[t.choice, disabled && { color: t.muted }]}>{label}</Text>
      {reason && <Text style={{ color: t.muted, fontSize: 14, marginTop: 3 }}>{reason}</Text>}
    </View>
    {!!changes?.length && <View style={s.changes}>
      {changes.map(({ id, name, image, delta }) => {
        const icon = image && artwork[image];
        const color = delta < 0 ? (t.dark ? '#ffb5a3' : '#943f2c') : (t.dark ? '#a6dfbd' : '#246343');
        return <View key={id} style={s.change}>
          {icon ? <Image source={icon} resizeMode="contain" style={s.changeIcon} />
            : <Text style={{ color: t.color, flexShrink: 1 }}>{name}</Text>}
          <Text style={[s.changeAmount, { color }]}>{delta < 0 ? '−' : '+'}{Math.abs(delta).toLocaleString(language)}</Text>
        </View>;
      })}
    </View>}
    <Text style={[s.arrow, { color: t.muted }]}>{disabled ? '–' : '›'}</Text>
  </Pressable>;
}

function EndingMark({ ink, gold, paper }: { ink: string; gold: string; paper: string }) {
  const { dark } = useAppearance();
  return <View accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={s.endingMark}>
    <View style={{ width: 156, height: 1, backgroundColor: gold, opacity: .55, position: 'absolute', top: 74 }} />
    <View style={[s.arch, { borderColor: gold, backgroundColor: paper }]}>
      <View style={[s.night, { backgroundColor: ink }]}>
        <View style={[s.moon, { backgroundColor: dark ? gold : paper }]} />
        <View style={[s.moon, { backgroundColor: ink, top: 7, left: 22 }]} />
        <View style={[s.hill, { backgroundColor: gold }]} />
        <View style={[s.hill, { backgroundColor: paper, left: 12, bottom: -37 }]} />
      </View>
    </View>
    {[[34, 33, 6], [59, 10, 3], [140, 22, 7], [155, 51, 3], [105, 42, 3], [83, 49, 2]].map(([left, top, size]) =>
      <View key={left} style={{ position: 'absolute', left, top, width: size, height: size, backgroundColor: gold, transform: [{ rotate: '45deg' }] }} />)}
    {[48, 32, 16].map(width => <View key={width} style={{ marginTop: 4, width, height: 1, backgroundColor: gold }} />)}
  </View>;
}

function EndingAction({ label, onPress, primary = false }: {
  label: string; onPress: () => void; primary?: boolean;
}) {
  const t = useAppearance();
  return <Pressable accessibilityRole="button" onPress={onPress}
    style={({ pressed }) => [s.endingAction, primary && { backgroundColor: t.color, minHeight: 54 }, pressed && s.pressed]}>
    <Text style={[t.choice, { textAlign: 'center', color: primary ? t.page : t.muted },
      primary && { fontWeight: '700' }]}>{label}</Text>
  </Pressable>;
}

function Choices({ choices, select, reduced, onOpen, bag }: {
  bag: ReactNode;
  choices: { choice: { id: string; text: string }; enabled: boolean; reason?: string; changes?: ChoiceChanges }[];
  select: (id: string) => void; reduced: boolean; onOpen: () => void;
}) {
  const t = useAppearance();
  const layout = useWindowLayout();
  const paired = layout.columns && choices.length > 1;
  const insets = useSafeAreaInsets();
  const [offset] = useState(() => new Animated.Value(0));
  const [measured, setMeasured] = useState(0);
  const busy = useRef(false);
  useEffect(() => {
    if (!measured) return;
    onOpen();
    const motion = Animated.timing(offset, { toValue: 1, duration: reduced ? 0 : 270,
      easing: Easing.bezier(.32, .72, 0, 1), useNativeDriver: true });
    motion.start();
    return () => motion.stop();
  }, [measured, offset, reduced, onOpen]);
  const commit = (id: string) => {
    if (busy.current) return;
    busy.current = true;
    if (reduced) { select(id); return; }
    Animated.timing(offset, { toValue: 0, duration: 155,
      easing: Easing.inOut(Easing.quad), useNativeDriver: true }).start(({ finished }) => {
      if (finished) select(id);
      else busy.current = false;
    });
  };
  const slide = (from: number, to: number) => offset.interpolate({ inputRange: [0, 1], outputRange: [from, to] });
  return <>
  <Animated.View onLayout={e => setMeasured(e.nativeEvent.layout.height)}
    style={[s.choiceSheet, { backgroundColor: t.panel, borderColor: t.line, maxHeight: layout.choiceHeight + insets.bottom, paddingBottom: Math.max(8, insets.bottom),
      opacity: measured ? 1 : 0, transform: [{ translateY: slide(measured, 0) }] }]}>
    <ScrollView bounces={false} contentContainerStyle={[s.choiceList, { maxWidth: paired ? layout.shelfWidth : layout.pageWidth }, paired && s.pairs]}>
      {choices.map(({ choice, enabled, changes, reason }, index) =>
        <View key={choice.id} style={paired && { width: index === choices.length - 1 && index % 2 === 0 ? '100%' : '49%' }}>
          <Action reason={reason} changes={changes} disabled={!enabled} label={choice.text} onPress={() => commit(choice.id)} />
        </View>)}
    </ScrollView>
  </Animated.View>
  <Animated.View pointerEvents="box-none" style={[s.floating, { bottom: 12 + insets.bottom,
    transform: [{ translateY: slide(0, -Math.max(0, measured - insets.bottom)) }] }]}>
    {bag}
  </Animated.View>
  </>;
}

const ImageHeight = createContext(600);

function Illustration({ name, at, caption }: { name: string; at: number; caption?: string }) {
  const t = useAppearance();
  const limit = useContext(ImageHeight);
  const copy = readerCopy[useContext(ReaderLanguage)];
  const ratio = artworkRatio[name] ?? 1;
  return <View style={[s.illustration, { maxWidth: limit * ratio, marginTop: at ? 18 : 0 }]}>
    <Image source={artwork[name]} resizeMode="contain" accessibilityLabel={copy.illustration}
      style={{ width: '100%', aspectRatio: ratio }} />
    {caption && <Text style={{ color: t.muted, textAlign: 'center', fontSize: 15, lineHeight: 23, marginTop: 8 }}>{caption}</Text>}
  </View>;
}

function illustrationFor(scene: Scene | undefined, text: string, continued: boolean) {
  const at = illustrationAt(scene, text, continued);
  if (at === undefined || !scene?.image) return;
  return { at, element: <Illustration name={scene.image} at={at} caption={scene.imageCaption} /> };
}

function PrintedPassage({ scene, text, continued = false }: { scene: Scene; text: string; continued?: boolean }) {
  const t = useAppearance();
  return <TypedText text={text} interval={0} style={t.prose}
    illustration={t.illustrations ? illustrationFor(scene, text, continued) : undefined} />;
}

function Reaction({ scene, before, label }: { scene: Scene; before: string; label: string }) {
  const t = useAppearance();
  return <>
    <PrintedPassage scene={scene} text={before.trimEnd()} />
    <QuoteText whole part="reaction" style={[s.chosen, t.choice, { color: t.muted, borderColor: t.line }]} text={label} />
  </>;
}

const PastScene = memo(function PastScene({ id, scene, entry }: { id: BookId; scene: Scene; entry: Progress['run']['history'][number] }) {
  const t = useAppearance();
  const scope = useContext(PassageContext);
  const choice = scene.choices.find(option => option.id === entry.choice);
  const input = inputPassage(scene, true);
  const parts = splitScene(id, entry.node, scene.text, scene.reactionAnchor);
  const reacted = parts && !!entry.reaction && parts.labels.includes(entry.reaction);
  return <View>
    {input && <View style={{ marginBottom: 18 }}><PrintedPassage scene={scene} text={input.before} /></View>}
    {reacted && <Reaction scene={scene} before={parts.before} label={entry.reaction!} />}
    <PassageContext.Provider value={reacted || input ? scope + '/after' : scope}>
      <PrintedPassage scene={scene} text={input?.content ?? (reacted ? parts.after : scene.text)} continued={!!reacted || !!input} />
    </PassageContext.Provider>
    <QuoteText whole part="choice" style={[s.chosen, t.choice, { color: t.muted, borderColor: t.line }]} text={choice?.text ?? ''} />
  </View>;
});

function Passage({ id, book: source, progress, download }: { id: BookId; book: Book; progress: Progress; download?: ReactNode }) {
  const t = useAppearance();
  const layout = useWindowLayout();
  const { width, height: windowHeight } = useWindowDimensions();
  const frame = width + 'x' + windowHeight + '/' + layout.gutter;
  const { change, issue, speed, prefs } = useLibrary();
  const { run } = progress;
  const name = id === 'theLAB' ? prefs.legacyReaderName || defaultNames[prefs.language] : '';
  const globals = useMemo(() => storyGlobals(run.history), [run.history]);
  const renderBook = useMemo(() => storyRenderer(id, source, name, cues[id]), [id, source, name]);
  const past = useMemo(() => historyScenes(source, run.history, renderBook), [source, run.history, renderBook]);
  const book = useMemo(() => renderBook(run.inventory, globals, run.assignment), [renderBook, run.inventory, globals, run.assignment]);
  const scene = book.scenes[run.node], ending = book.endings[run.node];
  const copy = readerCopy[prefs.language];
  const { setReading, play } = useSound();
  const track = chapterTrack(book, run);
  useFocusEffect(useCallback(() => {
    setReading(track);
    return () => setReading(null);
  }, [setReading, track]));
  const { owned } = useStore();
  const full = owned.includes(id);
  const boundary = access(id, progress, full) === 'boundary';
  const meter = useMemo(() => readingMeter(book, full ? undefined : catalog[id].stops), [book, full, id]);
  const percent = useMemo(() => meter(run), [meter, run]);
  useEffect(() => { metric(full ? 'full' : 'preview', id, percent); }, [id, full, percent]);
  useEffect(() => {
    if (ending) metric('ending', id);
  }, [id, ending]);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [expandedEnding, setExpandedEnding] = useState<string | null>(null);
  const [zoom, setZoom] = useState<string | null>(null);
  const notebook = useRef<{ back: () => void }>(null);
  const [quote, setQuote] = useState<Citation | null>(null);
  const [notes, setNotes] = useState<Note[] | null | undefined>(undefined);
  const [targets] = useState(() => new Map<string, Target>());
  const [focus, setFocus] = useState('');
  const [far, setFar] = useState(false);
  const readerFrame = useRef<ComponentRef<typeof View>>(null);
  useEffect(() => {
    let live = true;
    AsyncStorage.getItem(notesKey(testReader ? 'test:' + id : id)).then(raw => { if (live) setNotes(readNotes(raw)); })
      .catch(() => { if (live) setNotes(null); });
    return () => { live = false; };
  }, [id]);
  useEffect(() => {
    if (!focus) return;
    const timer = setTimeout(() => setFocus(''), 1900);
    return () => clearTimeout(timer);
  }, [focus]);
  const [panel, setPanel] = useState<'notes' | 'menu' | 'rewind' | 'endings' | 'bag' | 'detail' | 'restart' | 'settings' | 'buy' | null>(null);
  const parts = scene && splitScene(id, run.node, scene.text, scene.reactionAnchor);
  const reacted = parts && !!run.reaction && parts.labels.includes(run.reaction);
  const pause = parts && !reacted ? parts : undefined;
  const input = inputPassage(scene, !!run.assignment);
  const continued = !!reacted || !!(input && run.assignment);
  const quoteSentence = useCallback((value: Citation) => {
    setQuote(value);
    setPanel('notes');
  }, []);
  const tools = useMemo(() => {
    const marks = new Map<string, Note>();
    for (const note of notes ?? []) if (note.anchor && note.pen) marks.set(note.anchor, note);
    return { open: quoteSentence, targets, marks, focus, dark: t.dark };
  }, [quoteSentence, targets, notes, focus, t.dark]);
  const scope = run.history.length + '/' + run.node;
  const [restartCount, setRestartCount] = useState(0);
  const page = restartCount + '/' + run.node + '/' + run.turns + (continued ? '/after' : '');
  const [finishedPage, setFinishedPage] = useState(() => progress.cursor?.choices ? page : '');
  const finish = useCallback(() => setFinishedPage(page), [page]);
  const [reduced, setReduced] = useState(false);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const content = input?.content ?? (parts ? (reacted ? parts.after : parts.before.trimEnd()) : scene?.text ?? ending?.text ?? '');
  useEffect(() => {
    let active = true;
    AccessibilityInfo.isReduceMotionEnabled().then(value => { if (active) setReduced(value); });
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => { active = false; sub.remove(); };
  }, []);
  const viewport = useRef({ height: 0, offset: 0 });
  const current = useRef({ page: '', top: 0, bottom: 0, frame: '' });
  const manualPage = useRef('');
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
  const [readPage, setReadPage] = useState(() => progress.cursor?.choices ? page : '');
  const immediate = reduced || speed.ms === 0 || Boolean(ending);
  const complete = immediate || finishedPage === page;
  const checkVisible = useCallback(() => {
    if (!complete) return;
    const { height, offset } = viewport.current;
    if (current.current.page === page && height > 0 && offset + height >= current.current.bottom - 4) {
      setReadPage(page);
    }
  }, [complete, page]);
  useEffect(() => {
    const frame = requestAnimationFrame(checkVisible);
    return () => cancelAnimationFrame(frame);
  }, [checkVisible]);
  const insets = useSafeAreaInsets();
  const readyForAction = complete && readPage === page && Boolean(scene);
  const askingInput = readyForAction && input?.waiting;
  const choicesOpen = readyForAction && !input?.waiting;
  const getOffset = useCallback(() => current.current.page === page && pendingScroll.current === null
    ? Math.round(viewport.current.offset - current.current.top) : null, [page]);
  const { resume, onPosition, active } = useReadingPosition(id, progress, choicesOpen, getOffset);
  const offeredPage = useRef('');
  const previewFinished = choicesOpen && !pause && boundary;
  useEffect(() => {
    if (!previewFinished || !active || panel || offeredPage.current === page) return;
    metric('sampleEnd', id);
    if (testReader) return;
    const timer = setTimeout(() => {
      offeredPage.current = page;
      setPanel('buy');
    }, 1800);
    return () => clearTimeout(timer);
  }, [active, id, page, panel, previewFinished]);
  const clearance = (ending ? 16 : bagClearance) + (choicesOpen ? 0 : insets.bottom);
  const distance = () => latestDistance(current.current.bottom, clearance, viewport.current.height, viewport.current.offset);
  const checkLatest = () => {
    const { height } = viewport.current;
    setFar(current.current.page === page && height > 0 && distance() > Math.min(240, height * .42));
  };
  const latest = () => {
    manualPage.current = '';
    pendingScroll.current = null;
    setFocus('');
    scroll.current?.scrollTo({ y: Math.max(0, current.current.bottom + clearance - viewport.current.height),
      animated: !reduced && prefs.motion });
  };
  const openNote = (note: Note) => {
    const anchor = findCitation(note, targets);
    return anchor ? { ...note, anchor } : note;
  };
  const jump = (note: Note) => {
    const anchor = findCitation(note, targets);
    if (!anchor) return false;
    const target = targets.get(anchor);
    if (!target) return false;
    manualPage.current = page;
    pendingScroll.current = null;
    setPanel(null);
    setFocus(anchor);
    requestAnimationFrame(() => {
      readerFrame.current?.measureInWindow((_, top) => {
        target.locate(y => {
          const { height, offset } = viewport.current;
          scroll.current?.scrollTo({ y: Math.max(0, offset + y - top - height * .25), animated: !reduced && prefs.motion });
        });
      });
    });
    return true;
  };
  const keepLastLineVisible = useCallback(() => {
    const { height, offset } = viewport.current;
    if (current.current.page !== page || height <= 0 || manualPage.current === page) return;
    const target = current.current.bottom + clearance - height;
    if (target > offset + 1) scroll.current?.scrollTo({ y: target, animated: !reduced });
  }, [clearance, page, reduced]);
  const [savedPoint, setSavedPoint] = useState<Progress['important']>(null);
  const clearPoint = useCallback(() => setSavedPoint(null), []);
  const [dismissedHelp, setDismissedHelp] = useState('');
  const dismissHelp = useCallback(() => setDismissedHelp(page), [page]);
  const help = sceneHelp(id, run.node, scene);
  const select = (choice: string) => {
    if (input?.waiting || (boundary && !pause)) return;
    play('choice');
    manualPage.current = '';
    advancing.current = true;
    setReadPage('');
    setFinishedPage('');
    change(id, p => {
      if (!p || p.run !== run) return p ?? progress;
      if (pause) return pause.labels.includes(choice) ? reactToScene(p, choice) : p;
      return choose(source, p, choice);
    }, next => {
      if (next.important && next.important !== progress.important) setSavedPoint(next.important);
    });
  };
  const restart = () => {
    setPanel(null);
    setRestartCount(n => n + 1);
    manualPage.current = '';
    change(id, p => start(source, p?.endings, full ? undefined : catalog[id].previewStart));
  };
  const inventory = visibleInventory(book, run.inventory);
  const selected = (panel === 'bag' || panel === 'detail') && inventory.find(item => item.id === detailId);
  const dismissDetail = () => {
    if (zoom) return setZoom(null);
    setDetailId(null);
    if (panel === 'detail') setPanel(null);
  };
  const balances = currencyBalances(book, run.inventory);
  const toast = useAcquisitionToast(book, run, {
    paused: !active || panel !== null, reduced: reduced || !prefs.motion, accent: titles[id].color,
    inspect: itemId => {
      setDetailId(itemId);
      setPanel('detail');
    },
  });
  const [timelineOpen, setTimelineOpen] = useState(false);
  const timeline = panel === 'bag' && id === 'LastSignal' ? signalTimeline(book, run, prefs.language, choicesOpen) : null;
  const openBag = () => { setTimelineOpen(false); play('inventory'); setPanel('bag'); };
  const bag = toast ?? <Pressable onPress={openBag} accessibilityRole="button" accessibilityLabel={copy.bag}
    style={({ pressed }) => [s.bag, { backgroundColor: titles[id].color }, pressed && s.pressed]}>
    <InventoryIcon color="#fff8ed" />
  </Pressable>;
  const leave = () => router.canGoBack() ? router.back() : router.replace('/');
  const saved = progress.important && run.history[progress.important.index];
  const previous = saved && progress.important ? past[progress.important.index]?.choices.find(c => c.id === saved.choice)?.text : undefined;
  const total = full && (ending || panel === 'endings') ? Object.keys(book.endings).length : 0;
  const collection = copy.collection + '  ' + progress.endings.length + ' / ' + total;
  const gold = t.dark ? '#e0bc7e' : '#99652e';
  const rewind = () => {
    const next = rewindImportant(progress);
    if (next === progress) return;
    const target = next.run;
    const targetPage = restartCount + '/' + target.node + '/' + target.turns + (target.reaction ? '/after' : '');
    manualPage.current = '';
    advancing.current = false;
    setFinishedPage(targetPage);
    setReadPage(targetPage);
    setPanel(null);
    change(id, p => p?.run === run ? next : p ?? progress);
  };
  const [fromEnding, setFromEnding] = useState(false);
  const confirming = panel === 'rewind' || panel === 'restart';
  const cancelConfirmation = () => setPanel(fromEnding ? null : 'menu');
  return <SafeAreaView edges={['top', 'left', 'right']} style={[s.safe, { backgroundColor: t.page }]}>
    <StatusBar style={t.dark ? 'light' : 'dark'} />
    <View style={[s.header, { borderColor: t.line, minHeight: layout.headerHeight }]}>
      <BackButton onPress={leave} label={full ? copy.backLibrary : copy.backStore}
        style={ending ? s.endingBack : !layout.compact && balances.length ? s.wideBack : undefined} />
      <Text numberOfLines={1} adjustsFontSizeToFit style={[s.bookName, t.title, { color: t.color }, layout.compact && { fontSize: 17 }]}>{titles[id].name}{!full && !layout.compact && <Text style={[s.small, { color: t.muted }]}>  {copy.preview}</Text>}</Text>
      <View style={s.tools}>
        {ending ? <Pressable accessibilityRole="button" accessibilityLabel={copy.bag} onPress={openBag}
          style={({ pressed }) => [s.iconButton, pressed && s.pressed]}><InventoryIcon color={t.color} /></Pressable>
          : balances[0] && <Balance currency={balances[0]} header />}
        <Pressable onPress={() => setPanel('menu')} accessibilityRole="button" accessibilityLabel={copy.menu}
          style={({ pressed }) => [s.iconButton, pressed && s.pressed]}><MenuIcon /></Pressable>
      </View>
    </View>
    {download && <View style={{ paddingHorizontal: layout.gutter }}>{download}</View>}
    <View ref={readerFrame} collapsable={false} style={{ flex: 1 }}>
    <QuoteContext.Provider value={tools}>
    <ImageHeight.Provider value={layout.imageHeight}>
    <ScrollView removeClippedSubviews={false} style={{ flex: 1 }} ref={scroll} contentContainerStyle={[s.paper, { paddingBottom: clearance, maxWidth: layout.pageWidth, paddingHorizontal: layout.gutter }]}
      onLayout={e => {
        viewport.current.height = e.nativeEvent.layout.height;
        setViewportHeight(viewport.current.height);
        alignScene();
        checkLatest();
        if (choicesOpen) keepLastLineVisible();
        checkVisible();
      }}
      onContentSizeChange={(_, height) => { contentHeight.current = height; alignScene(); }}
      onScrollBeginDrag={() => { manualPage.current = page; }}
      onScroll={e => { viewport.current.offset = e.nativeEvent.contentOffset.y; checkVisible(); checkLatest(); }} scrollEventThrottle={32}>
      {run.history.map((entry, i) => <PassageContext.Provider key={i} value={i + '/' + entry.node}>
        <PastScene id={id} entry={entry} scene={past[i]} />
      </PassageContext.Provider>)}
      <PassageContext.Provider value={scope}>
        {input && run.assignment && <View style={{ marginBottom: 18 }}><PrintedPassage scene={scene} text={input.before} /></View>}
        {reacted && <View><Reaction scene={scene} before={parts.before} label={run.reaction!} /></View>}
      </PassageContext.Provider>
      <PassageContext.Provider value={continued ? scope + '/after' : scope}>
      <View key={page} style={ending && { minHeight: Math.max(0, viewportHeight - clearance - 12) }} onLayout={e => {
        const { y, height } = e.nativeEvent.layout;
        const entered = current.current.page !== page;
        const resized = !entered && current.current.frame !== frame;
        const relative = viewport.current.offset - current.current.top;
        const reflow = panel === 'settings' && current.current.top !== y;
        current.current = { page, top: y, bottom: y + height, frame };
        setSceneHeight(height);
        checkLatest();
        if (resized) {
          const top = Math.max(0, y - 12);
          const bottom = Math.max(top, y + height + clearance - viewport.current.height);
          pendingScroll.current = choicesOpen ? bottom : Math.max(0, Math.min(bottom, y + relative));
          alignScene();
        } else if (entered || reflow) {
          const top = run.history.length || reacted ? Math.max(0, y - 12) : 0;
          pendingScroll.current = entered && resume ? Math.max(0, Math.min(y + resume.offset,
            Math.max(top, y + height + clearance - viewport.current.height))) : top;
          alignScene();
        } else if (prefs.follow && manualPage.current !== page && !immediate && pendingScroll.current === null) {
          keepLastLineVisible();
        }
        checkVisible();
      }}>
      {issue ? <Text style={s.error}>{issue}</Text> : null}
      {ending && <View style={[s.endingHeading, { marginTop: layout.short ? 6 : 26 }]}>
        <EndingMark ink={t.dark ? t.card : '#304845'} paper={t.page} gold={gold} />
        <Text style={[s.discovery, { color: t.dark ? gold : t.muted }]}>{progress.newEnding === run.node ? copy.newEnding : copy.repeatEnding}</Text>
        <Text accessibilityRole="header" style={[s.endTitle, t.title, { color: t.color }]}>{ending.title}</Text>
      </View>}
      <TypedText key={page} onPosition={onPosition} resumeAt={resume?.end} illustration={t.illustrations ? illustrationFor(scene, content, continued) : undefined}
        cue={resume?.choices || repeatEffect(book, run) ? undefined : sceneCue(scene, content, continued)} style={[t.prose, { marginBottom: 18 },
          ending && content.length <= 100 && { textAlign: 'center', alignSelf: 'center', width: '100%', maxWidth: 292,
            ...(Platform.OS === 'web' && { wordBreak: 'keep-all' }) }]} text={content}
        interval={complete ? 0 : speed.ms} paused={!active || panel !== null} finish={finish} />
      {ending?.image && t.illustrations && <Illustration name={ending.image} at={0} />}
      {ending && <View style={s.actions}>
        {total > 0 && <View style={s.collection}>
          <Text style={{ color: t.muted, fontSize: 14, fontWeight: '600', fontVariant: ['tabular-nums'] }}>{collection}</Text>
          <View style={s.track}>
            {total <= 36 ? Array.from({ length: total }, (_, i) =>
              <View key={i} style={{ flex: 1, backgroundColor: i < progress.endings.length ? gold : t.line }} />)
              : <View style={{ flex: 1, backgroundColor: t.line }}><View style={{ height: 4, width: `${100 * progress.endings.length / total}%`, backgroundColor: gold }} /></View>}
          </View>
        </View>}
        <EndingAction primary label={copy.startOver} onPress={() => { setFromEnding(true); setPanel('restart'); }} />
        <View style={s.endingLinks}>
          {previous && <EndingAction label={copy.checkpointLink} onPress={() => { setFromEnding(true); setPanel('rewind'); }} />}
          {previous && <View style={{ width: 1, height: 14, backgroundColor: t.line }} />}
          <EndingAction label={copy.toLibrary} onPress={leave} />
        </View>
      </View>}
      </View>
      </PassageContext.Provider>
      {!ending && run.history.length > 0 && <View pointerEvents="none"
        style={{ height: Math.max(0, viewportHeight - sceneHeight - clearance - 12) }} />}
    </ScrollView>
    </ImageHeight.Provider>
    </QuoteContext.Provider>
    {far && <View pointerEvents="box-none" style={[s.latest, { bottom: (choicesOpen ? 0 : insets.bottom) + (toast ? 126 : 17) }]}>
      <Pressable accessibilityRole="button" accessibilityLabel={copy.latest} onPress={latest}
        style={[s.latestButton, { backgroundColor: t.color }]}>
        <Text style={{ color: t.page, fontSize: 14, fontWeight: '600' }}>↓  {copy.latest}</Text>
      </Pressable>
    </View>}
    {savedPoint && savedPoint === progress.important
      ? <ReaderToast key={savedPoint.index} label={copy.saved} reduced={reduced || !prefs.motion} dismiss={clearPoint} />
      : help && choicesOpen && !previewFinished && active && !panel && !toast && !resume?.choices && dismissedHelp !== page
        ? <ReaderToast key={page} help label={help} reduced={reduced || !prefs.motion} dismiss={dismissHelp} />
        : null}
    {(!ending || !!toast) && !askingInput && (!choicesOpen || (!pause && boundary)) && <View pointerEvents="box-none" style={[s.floating, { bottom: 12 + (choicesOpen ? 0 : insets.bottom) }]}>{bag}</View>}
    </View>
    {askingInput && <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={{ flexShrink: 1, backgroundColor: t.panel, maxHeight: '90%' }}>
      <ScrollView style={{ flexGrow: 0 }} keyboardShouldPersistTaps="handled" onLayout={keepLastLineVisible}
        contentContainerStyle={{ alignSelf: 'center', width: '100%', maxWidth: layout.pageWidth,
          paddingHorizontal: layout.gutter, paddingTop: 16, paddingBottom: Math.max(insets.bottom, 16) }}>
        <StoryInput key={page} input={input} onConfirm={value => {
          play('choice');
          manualPage.current = '';
          advancing.current = true;
          setReadPage('');
          setFinishedPage('');
          change(id, p => p?.run === run ? assignVariable(p, input.id, value) : p ?? progress);
        }} />
      </ScrollView>
    </KeyboardAvoidingView>}
    {previewFinished && <SafeAreaView edges={['bottom']} style={{ paddingHorizontal: 20, paddingTop: 12, backgroundColor: t.panel }}>
      <Text style={[s.small, { color: t.muted }]}>{progress.excerpt
        ? copy.excerptEnd
        : copy.previewEnd}</Text>
      <Action label={copy.purchase(titles[id].name, !!progress.excerpt)} onPress={() => { offeredPage.current = page; setPanel('buy'); }} />
    </SafeAreaView>}
    {panel === 'buy' && boundary && <Sheet title={copy.fullTitle(titles[id].name)} close={() => setPanel(null)}>
      <Text style={[s.small, { color: t.muted }]}>{progress.excerpt ? copy.excerptEnd : copy.previewEnd}</Text>
      <Text style={[s.prose, { color: t.color }]}>{catalog[id].question}</Text>
      <Offer id={id} />
      <Pressable accessibilityRole="button" onPress={leave} style={{ minHeight: 44, justifyContent: 'center', alignItems: 'center' }}>
        <Text style={{ color: t.muted }}>{copy.backStore}</Text>
      </Pressable>
    </Sheet>}
    {choicesOpen && (pause || !boundary) && <Choices bag={bag} onOpen={keepLastLineVisible} key={page} choices={pause
      ? pause.labels.map(text => ({ choice: { id: text, text }, enabled: true }))
      : options(book, run).map(option => ({
        ...option, reason: option.enabled ? undefined : lockedChoiceReason(prefs.language, book, run, option.choice),
        changes: option.enabled ? choiceChanges(book, run, option.choice) : undefined,
      }))} select={select} reduced={reduced || !prefs.motion} />}
    {panel && panel !== 'buy' && <Sheet standalone={panel === 'notes' || panel === 'menu' || confirming || panel === 'detail'} full={panel === 'settings'} title={copy[panel]}
      overlay={timelineOpen && timeline && zoom ? <ImageZoom image={zoom} close={dismissDetail} /> : selected && <ItemDialog item={book.items[selected.id]} zoom={zoom} expand={setZoom} close={dismissDetail} />}
      close={selected || zoom ? dismissDetail : () => { setDetailId(null); setZoom(null); setPanel(null); }}
      back={panel === 'notes' ? () => notebook.current?.back() : panel === 'menu' || panel === 'bag' || panel === 'detail' ? undefined : confirming ? cancelConfirmation : () => setPanel('menu')}>
      {panel === 'notes' && <Notebook ref={notebook} key={id} bookId={id} quote={quote}
        list={notes} setList={setNotes} jump={jump} resolve={openNote}
        close={() => { setQuote(null); setPanel(null); }} menu={() => setPanel('menu')} />}
      {panel === 'menu' && <StoryMenu full={full} reduced={reduced || !prefs.motion} previous={previous}
        close={() => setPanel(null)} open={next => { setFromEnding(false); setPanel(next); }} />}
      {panel === 'rewind' && previous && <StoryConfirmDialog title={copy.rewindQuestion} previous={previous}
        info={copy.rewindInfo} action={copy.goBack} cancel={cancelConfirmation} confirm={rewind} />}
      {panel === 'restart' && <StoryConfirmDialog title={copy.restart} info={copy.restartInfo} retained={copy.retained}
        action={copy.reread} cancel={cancelConfirmation} confirm={restart} />}
      {panel === 'settings' && <ReadingSettings />}
      {panel === 'endings' && full && <>
        <Text style={{ color: t.muted, marginBottom: 8 }}>{collection}</Text>
        {!progress.endings.length && <Text style={[s.body, { color: t.color }]}>{copy.emptyEndings}</Text>}
        {progress.endings.map(k => {
          const found = book.endings[k];
          const expanded = expandedEnding === k;
          if (!found.image) return <Text key={k} style={[s.body, { color: t.color }]}>{found.title}</Text>;
          return <View key={k}>
            <Pressable accessibilityRole="button" accessibilityState={{ expanded }}
              onPress={() => setExpandedEnding(expanded ? null : k)} style={s.endingRow}>
              <Text style={[s.body, { color: t.color, flex: 1 }]}>{found.title}</Text>
              <Text style={{ color: t.muted }}>{expanded ? copy.collapse : copy.revisit}</Text>
            </Pressable>
            {expanded && <>
              <Text style={[s.body, { color: t.color }]}>{found.text}</Text>
              {t.illustrations && <Illustration name={found.image} at={1} />}
            </>}
          </View>;
        })}
      </>}
      {timeline && <Action label={timelineOpen ? copy.bag : timeline.title} onPress={() => setTimelineOpen(!timelineOpen)} />}
      {timeline && timelineOpen && <>
        <Text style={[s.body, { color: t.muted }]}>{timeline.status}</Text>
        {!timeline.entries.length && <Text style={[s.body, { color: t.color }]}>{timeline.empty}</Text>}
        {timeline.entries.map(row => <View key={row.time + row.text} style={[s.entry, { borderColor: t.line }]}>
          <Text style={[s.item, { color: t.muted, minWidth: 92 }]}>{row.time}</Text>
          <Text style={[s.body, { color: t.color, flex: 1 }]}>{row.text}</Text>
        </View>)}
        {timeline.plates.map(item => t.illustrations
          ? <Pressable key={item.image} accessibilityRole="button" accessibilityLabel={copy.enlargeImage(item.caption)}
              onPress={() => setZoom(item.image)}>
              <Illustration name={item.image} caption={item.caption + '  ·  ' + copy.enlarge} at={1} />
            </Pressable>
          : <Text key={item.image} style={[s.body, { color: t.color }]}>{item.caption}</Text>)}
      </>}
      {panel === 'bag' && !(timeline && timelineOpen) && <>
        {balances.map(currency => <View key={currency.id} style={[s.wallet, { backgroundColor: t.panel }]}>
          <Text style={[s.item, { color: t.color }]}>{copy.balance(currency.name)}</Text><Balance currency={currency} />
        </View>)}
        {!inventory.length && <Text style={[s.body, { color: t.color }]}>{copy.emptyBag}</Text>}
        {inventory.map(item => {
          const inspect = !!book.items[item.id].details?.length;
          const row = <View style={[s.entry, { borderColor: t.line }]}>
          {item.image && <Image source={artwork[item.image]} resizeMode="contain" style={s.thumbnail} />}
          <View style={{ flex: 1 }}>
          <Text style={[s.item, { color: t.color }]}>{item.name}{item.count !== null ? '  ×' + item.count : ''}</Text>
          <Text style={[s.body, { color: t.color }]}>{item.description}</Text>
          {inspect && <Text style={{ color: t.muted, marginTop: 5, fontSize: 14, fontWeight: '600' }}>{copy.inspect}  ›</Text>}
          </View></View>;
          return inspect ? <Pressable key={item.id} accessibilityRole="button" accessibilityLabel={copy.inspectItem(item.name)}
            style={({ pressed }) => ({ opacity: pressed ? .65 : 1 })} onPress={() => setDetailId(item.id)}>{row}</Pressable>
            : <View key={item.id}>{row}</View>;
        })}
      </>}
    </Sheet>}
  </SafeAreaView>;
}

export default function Reader() {
  const t = useAppearance();
  const params = useLocalSearchParams<{ id: string; preview?: string }>();
  const id = params.id;
  const valid = typeof id === 'string' && Object.hasOwn(catalog, id) && visibleIds.includes(id);
  const bookId = id as BookId;
  const { deferred, shelf, ready, change, issue, prefs } = useLibrary();
  const copy = readerCopy[prefs.language];
  const { owned, retry } = useStore();
  const full = owned.includes(bookId);
  const download = useStoryDownload(bookId, full);
  const waiting = valid && full && needsPack(bookId) && !download?.playable
    && !(hasInstalledPack(bookId) && (testReader || download?.status === 'error'));
  const [requested, setRequested] = useState<BookId>();
  const progress = valid ? shelf[bookId] : undefined;
  const label = full ? copy.downloadingFull : copy.downloadingPreview;
  const failed = download?.status === 'error';
  const downloadStatus = download?.status;
  const directPreview = params.preview === '1' && ready && valid && !full && !deferred.has(bookId)
    && (!progress || access(bookId, progress, false) !== 'locked');
  const wantsPreview = directPreview || requested === bookId;
  const entered = wantsPreview && download?.playable;
  const leave = () => router.canGoBack() ? router.back() : router.replace('/');
  const downloadPreview = useCallback(() => {
    void installStory(bookId).catch(error => {
      if (__DEV__) console.warn('Preview download failed', bookId, error);
    });
  }, [bookId]);
  useEffect(() => {
    if (directPreview) downloadPreview();
  }, [directPreview, downloadPreview]);
  const preview = () => {
    setRequested(bookId);
    downloadPreview();
  };
  useEffect(() => {
    if (!valid || !ready || !full) return;
    if (waiting) {
      if (!downloadStatus) retry(bookId);
    } else if (!progress || progress.excerpt) change(bookId, p => openFull(books[bookId], p));
  }, [bookId, change, progress, ready, valid, full, waiting, downloadStatus, retry]);
  useEffect(() => {
    if (!valid || !ready || full || !entered || progress) return;
    change(bookId, p => p ?? start(books[bookId], [], catalog[bookId].previewStart));
  }, [bookId, change, entered, full, progress, ready, valid]);
  if (!valid) return <Redirect href="/" />;
  if (waiting || (!full && wantsPreview && !entered)) return <SafeAreaView style={[s.safe, { backgroundColor: t.page }]}>
    <BackButton style={s.downloadBack} onPress={full || directPreview ? leave : () => setRequested(undefined)} />
    <View style={s.downloadScreen}>
      <View style={s.downloadPanel}>
        <Text accessibilityRole="header" style={[s.downloadTitle, t.title, { color: t.color }]}>{titles[bookId].name}</Text>
        {failed ? <>
          <Text accessibilityRole="alert" style={[s.body, { color: t.color }]}>{copy.downloadError}</Text>
          <View><Action label={copy.retry} onPress={full ? () => retry(bookId) : preview} /></View>
        </> : <DownloadProgress label={label} percent={download?.percent} />}
      </View>
    </View>
  </SafeAreaView>;
  if (!ready) return <SafeAreaView style={[s.safe, { backgroundColor: t.page }]}><Text style={[s.body, { color: t.color }]}>{issue || copy.opening}</Text></SafeAreaView>;
  if (!full && (!entered || (progress && access(bookId, progress, false) === 'locked'))) {
    const locked = (deferred.has(bookId) && !!books[bookId]) || progress && access(bookId, progress, false) === 'locked';
    return <Introduction id={bookId} saved={!!locked} resume={!!progress}
      preview={locked ? undefined : preview} />;
  }
  if (!progress || (full && progress.excerpt)) return <SafeAreaView style={[s.safe, { backgroundColor: t.page }]}><Text style={[s.body, { color: t.color }]}>{issue || copy.opening}</Text></SafeAreaView>;
  return <ReaderLanguage.Provider value={prefs.language}>
    <Passage key={bookId + String(full)} id={bookId} book={books[bookId]} progress={progress}
      download={download?.status === 'loading' ? <DownloadProgress label={label} percent={download.percent} />
        : failed ? <View style={[s.mediaIssue, { backgroundColor: t.panel }]}>
          <Text accessibilityLiveRegion="polite" style={[s.small, { color: t.color, flexGrow: 1, flexBasis: 165 }]}>{copy.partialDownload}</Text>
          <Pressable accessibilityRole="button" onPress={full ? () => retry(bookId) : preview}
            style={({ pressed }) => [s.retryMedia, pressed && s.pressed]}>
            <Text style={{ color: t.color, fontWeight: '600', textDecorationLine: 'underline' }}>{copy.retryMedia}</Text>
          </Pressable>
        </View> : undefined} />
  </ReaderLanguage.Provider>;
}
const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#faf7f1' }, header: { paddingHorizontal: 10, minHeight: 54, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 1, borderColor: '#d5cdbf' },
  mediaIssue: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 8, paddingHorizontal: 12, paddingVertical: 4, borderRadius: 10 },
  retryMedia: { minHeight: 44, justifyContent: 'center' },
  downloadBack: { alignSelf: 'flex-start', marginLeft: 10 },
  downloadScreen: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 24, paddingBottom: 52 },
  downloadPanel: { width: '100%', maxWidth: 400, gap: 8 },
  downloadTitle: { fontSize: 26, marginBottom: 6 },
  endingBack: { width: 88, paddingRight: 44 },
  wideBack: { width: 78, paddingRight: 22 },
  bookName: { flex: 1, textAlign: 'center', fontSize: 22, color: '#302723' },
  paper: { width: '100%', maxWidth: 640, alignSelf: 'center', padding: 22, paddingBottom: 44 }, small: { fontSize: 13, color: '#726656', lineHeight: 21 },
  illustration: { alignSelf: 'center', width: '100%', marginBottom: 20, borderRadius: 6, overflow: 'hidden' }, prose: { fontSize: 18, lineHeight: 31, color: '#302a24' },
  chosen: { alignSelf: 'flex-start', marginVertical: 22, paddingLeft: 12, borderLeftWidth: 2,
    borderColor: '#b4967c', color: '#745b49', fontSize: 16, lineHeight: 24 },
  choiceSheet: { backgroundColor: '#eee8de', borderTopLeftRadius: 22, borderTopRightRadius: 22,
    borderWidth: StyleSheet.hairlineWidth, borderColor: '#c7bdaf', overflow: 'hidden' },
  pairs: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  choiceList: { width: '100%', maxWidth: 640, alignSelf: 'center', paddingHorizontal: 16, paddingTop: 10, paddingBottom: 6 },
  actions: { marginTop: 'auto', paddingTop: 24, gap: 8 }, action: { flexGrow: 1, minHeight: 52, borderRadius: 7, borderWidth: 1, borderColor: '#ccc2b3', backgroundColor: '#fffdf8', paddingHorizontal: 16, paddingVertical: 13, flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 5 },
  changes: { flexDirection: 'row', flexWrap: 'wrap', maxWidth: '55%', justifyContent: 'flex-end', gap: 8 },
  change: { flexDirection: 'row', alignItems: 'center', gap: 3, maxWidth: '100%' },
  changeIcon: { width: 25, height: 25 },
  changeAmount: { fontSize: 15, fontWeight: '700', fontVariant: ['tabular-nums'] },
  arrow: { fontSize: 21, color: '#81635a' }, pressed: { opacity: .6 },
  endingRow: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 12 },
  endingHeading: { alignItems: 'center', marginBottom: 24 },
  endingMark: { width: 184, height: 100, alignItems: 'center', paddingTop: 5 },
  arch: { width: 54, height: 70, borderTopLeftRadius: 27, borderTopRightRadius: 27, borderWidth: 1, padding: 4, paddingBottom: 0 },
  night: { flex: 1, borderTopLeftRadius: 22, borderTopRightRadius: 22, overflow: 'hidden' },
  moon: { position: 'absolute', width: 18, height: 18, borderRadius: 9, top: 11, left: 17 },
  hill: { position: 'absolute', width: 54, height: 54, left: -26, bottom: -32, transform: [{ rotate: '45deg' }] },
  discovery: { fontSize: 13, letterSpacing: 1.6, fontWeight: '600', marginTop: 12, textAlign: 'center' },
  endTitle: { fontSize: 32, textAlign: 'center', lineHeight: 44, marginTop: 9 },
  collection: { alignItems: 'center', gap: 12, marginBottom: 24 },
  track: { width: '78%', maxWidth: 300, flexDirection: 'row', height: 4, gap: 3 },
  endingLinks: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', flexWrap: 'wrap' },
  endingAction: { minHeight: 48, paddingHorizontal: 18, paddingVertical: 10, borderRadius: 10, justifyContent: 'center', alignItems: 'center' },
  tools: { flexShrink: 1, flexDirection: 'row', alignItems: 'center' },
  iconButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 12 },
  item: { fontSize: 16, fontWeight: '700', color: '#45372f', marginBottom: 4 }, body: { fontSize: 16, lineHeight: 25, color: '#574b40' },
  latest: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  latestButton: { minHeight: 44, paddingHorizontal: 18, borderRadius: 24, justifyContent: 'center', boxShadow: '0 2px 8px #26172130' },
  floating: { position: 'absolute', right: 16, left: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 10 },
  bag: { width: 54, height: 54, borderRadius: 27, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: '#ffffff55', boxShadow: '0 3px 10px #26172138' },
  balance: { flexDirection: 'row', alignItems: 'center', gap: 4, marginRight: 4 },
  amount: { fontSize: 16, fontWeight: '700', fontVariant: ['tabular-nums'] },
  wallet: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 12,
    marginBottom: 12, borderRadius: 12, backgroundColor: '#f1e7da' },
  thumbnail: { width: 60, height: 60 },
  entry: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 10, borderBottomWidth: 1, borderColor: '#e4dacc' }, error: { color: '#a33a31' },
});
