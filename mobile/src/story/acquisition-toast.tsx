import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Image, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { acquisitionNotices, canInspectGain, type Book, type Run } from './engine';
import { useAppearance, useLibrary } from './library';
import { describeChanges, readerCopy } from './reader-copy';
import { InventoryIcon } from './reader-icons';
import { artwork } from './media';

type Batch = ReturnType<typeof acquisitionNotices>;

// Keep the queue and timer on the reader. The bag changes parents as the choice sheet opens.
export function useAcquisitionToast(book: Book, run: Run, {
  paused, reduced, accent, inspect,
}: { paused: boolean; reduced: boolean; accent: string; inspect: (id: string) => void }) {
  const theme = useAppearance();
  const { language } = useLibrary().prefs;
  const copy = readerCopy[language];
  const previous = useRef(run);
  const [queue, setQueue] = useState<Batch[]>([]);
  const batch = queue[0];
  const [phase] = useState(() => new Animated.Value(0));
  const [size, setSize] = useState({ width: 54, height: 54 });
  const [interactive, setInteractive] = useState(false);
  useEffect(() => {
    const before = previous.current;
    previous.current = run;
    if (run.turns < before.turns) setQueue([]);
    const changes = acquisitionNotices(book, before, run);
    if (!changes.length) return;
    const groups: Batch[] = [];
    for (let i = 0; i < changes.length; i += 2) groups.push(changes.slice(i, i + 2));
    setQueue(pending => [...pending, ...groups]);
  }, [book, run]);

  const actionable = batch?.some(change => canInspectGain(book, run.inventory, change));
  const description = describeChanges(language, batch);
  useLayoutEffect(() => {
    phase.setValue(reduced ? 1 : 0);
  }, [batch, phase, reduced]);

  useEffect(() => {
    if (paused || !batch || !description) return;
    if (Platform.OS !== 'web') AccessibilityInfo.announceForAccessibility(description);
    let timer: ReturnType<typeof setTimeout> | undefined;
    // Animated.timing stops when its last view detaches. A choice sheet
    // reparents the entire control, so run the short transitions on the
    // reader's clock and publish frames to whichever view is mounted.
    let frame: number | undefined;
    const transition = (from: number, to: number, duration: number, done: () => void) => {
      const start = performance.now();
      const ease = to ? Easing.out(Easing.quad) : Easing.inOut(Easing.quad);
      const tick = () => {
        const ratio = Math.min(1, (performance.now() - start) / duration);
        phase.setValue(from + (to - from) * ease(ratio));
        if (ratio < 1) frame = requestAnimationFrame(tick);
        else done();
      };
      frame = requestAnimationFrame(tick);
    };
    const retire = () => {
      setQueue(pending => pending[0] === batch ? pending.slice(1) : pending);
    };
    const hold = () => {
      setInteractive(true);
      timer = setTimeout(() => {
        setInteractive(false);
        if (reduced) return retire();
        transition(1, 0, 260, retire);
      }, actionable ? 5000 : 2500);
    };
    if (reduced) hold();
    else transition(0, 1, 350, hold);
    return () => {
      clearTimeout(timer);
      if (frame !== undefined) cancelAnimationFrame(frame);
    };
  }, [batch, description, actionable, paused, phase, reduced]);

  if (!batch) return null;
  function open(id: string) {
    // Keep any other unexamined clue in this batch for when the reader returns.
    setQueue(pending => {
      if (pending[0] !== batch) return pending;
      const rest = batch.filter(change => change.id !== id && canInspectGain(book, run.inventory, change));
      return rest.length ? [rest, ...pending.slice(1)] : pending.slice(1);
    });
    setInteractive(false);
    inspect(id);
  }
  const ramp = (inputRange: number[], outputRange: number[]) =>
    phase.interpolate({ inputRange, outputRange, extrapolate: 'clamp' });
  const enabled = interactive && actionable && !paused;
  return <View pointerEvents={enabled ? 'box-none' : 'none'} style={styles.anchor}
    onLayout={({ nativeEvent: { layout } }) => setSize(prev =>
      prev.width === layout.width && prev.height === layout.height ? prev : { width: layout.width, height: layout.height })}>
    <Animated.View pointerEvents="none" style={[styles.shell, {
      width: ramp([0, .12, .72, 1], [54, 54, size.width + 4, size.width]),
      height: ramp([0, .12, .72, 1], [54, 54, size.height + 2, size.height]),
      borderRadius: ramp([0, 1], [27, 21]),
      backgroundColor: phase.interpolate({ inputRange: [0, .12, .66, 1], outputRange: [accent, accent, theme.card, theme.card] }),
      borderColor: phase.interpolate({ inputRange: [0, 1], outputRange: ['#ffffff55', theme.line] }),
    }]} />
    <Animated.View pointerEvents="none" accessible={false} style={[styles.bag, {
      opacity: ramp([0, .12, .42], [1, .92, 0]),
      transform: [{ scale: ramp([0, .10, .42], [1, 1.1, .55]) }],
    }]}><InventoryIcon color="#fff8ed" /></Animated.View>
    <Animated.View pointerEvents={enabled ? 'box-none' : 'none'} accessible={!actionable}
      accessibilityLabel={actionable ? undefined : description} style={[styles.toast, {
        opacity: ramp([.72, .98], [0, 1]),
        transform: [{ translateX: ramp([.72, .98], [8, 0]) }],
      }]}>
    {batch.map(({ id, name, image, delta }) => {
      const source = image && artwork[image];
      const color = delta < 0 ? (theme.dark ? '#ffb5a3' : '#943f2c') : (theme.dark ? '#a6dfbd' : '#246343');
      const show = canInspectGain(book, run.inventory, { id, delta });
      return <View key={id} pointerEvents="box-none" style={styles.row}>
        {source ? <Image source={source} resizeMode="contain" style={styles.icon} /> : null}
        <Text numberOfLines={2} style={[styles.label, { color: theme.color }]}>{name}</Text>
        <Text style={[styles.amount, { color }]}>{delta < 0 ? '−' : '+'}{Math.abs(delta).toLocaleString(language)}</Text>
        {show && <Pressable accessibilityRole="button" accessibilityLabel={copy.detailsFor(name)}
          disabled={!enabled} onPress={() => open(id)} style={({ pressed }) => [styles.inspect, { opacity: pressed ? .6 : 1 }]}>
          <Text style={[styles.link, { color: theme.color }]}>{copy.detail} ›</Text>
        </Pressable>}
      </View>;
    })}
    </Animated.View>
  </View>;
}

const styles = StyleSheet.create({
  anchor: { flexShrink: 1, maxWidth: '100%', minHeight: 54, minWidth: 54, justifyContent: 'center' },
  shell: { position: 'absolute', right: 0, bottom: 0, borderWidth: 1, boxShadow: '0 3px 10px #26172138' },
  bag: { position: 'absolute', right: 0, bottom: 0, width: 54, height: 54, alignItems: 'center', justifyContent: 'center' },
  toast: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10,
    paddingVertical: 5, paddingLeft: 12, paddingRight: 14, minHeight: 54 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 5, maxWidth: '100%' },
  inspect: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 4 },
  link: { fontSize: 14, fontWeight: '700' },
  icon: { width: 30, height: 30 },
  label: { flexShrink: 1, fontSize: 14, lineHeight: 20, fontWeight: '600' },
  amount: { fontSize: 15, fontWeight: '700', fontVariant: ['tabular-nums'] },
});
