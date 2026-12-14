import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { QuoteText } from './quote-text';
import type { StyleProp, TextStyle } from 'react-native';
import { SceneSound } from './sound';
import { typingSteps } from './pacing';

export function TypedText({ text, interval, paused = false, finish, style, cue, illustration, resumeAt = 0, onPosition }: {
  resumeAt?: number; onPosition?: (end: number) => void;
  illustration?: { at: number; element: ReactNode };
  cue?: { name: string; at: number };
  text: string; interval: number; paused?: boolean; finish?: () => void; style: StyleProp<TextStyle>;
}) {
  const imageAt = illustration?.at;
  const steps = useMemo(() => interval ? typingSteps(text, imageAt) : [], [text, interval, imageAt]);
  const [index, setIndex] = useState(() => {
    if (!resumeAt) return 0;
    const found = steps.findIndex(step => step.end >= resumeAt);
    return found < 0 ? Math.max(0, steps.length - 1) : found;
  });
  const position = useRef(steps[index]?.at ?? 0);
  const done = !interval || index >= steps.length - 1;
  useEffect(() => {
    if (done) { finish?.(); return; }
    if (paused) return;
    const start = performance.now();
    const from = position.current;
    const elapsed = () => from + (performance.now() - start) / interval;
    let timer: ReturnType<typeof setTimeout>;
    let current = 0;
    const tick = () => {
      const now = elapsed();
      // Catch up in one render if a frame was slow, without accumulating timer drift.
      while (current + 1 < steps.length && steps[current + 1].at <= now) current++;
      setIndex(current);
      const next = steps[current + 1];
      if (next) timer = setTimeout(tick, Math.max(12, (next.at - now) * interval));
    };
    timer = setTimeout(tick, 0);
    return () => {
      clearTimeout(timer);
      position.current = elapsed();
    };
  }, [done, finish, interval, paused, steps]);

  const { end, sentenceEnd } = steps[index] ?? { end: text.length, sentenceEnd: text.length };
  useEffect(() => { onPosition?.(done ? text.length : end); }, [onPosition, done, end, text.length]);
  const cut = illustration?.at ?? 0;
  const showImage = illustration && (done || end > cut || (end === cut && steps[index + 1]?.end !== cut));
  const start = showImage ? cut + (text.slice(cut).match(/^\s*/)?.[0].length ?? 0) : 0;
  // Reserve only the current sentence. Keep the same timer and sound player across the illustration.
  return <>
    {cue && resumeAt <= cue.at && <SceneSound name={cue.name} reached={done || end > cue.at} />}
    {showImage && cut > 0 && <QuoteText style={style} text={text.slice(0, cut).trimEnd()} />}
    {showImage && illustration.element}
    {start < text.length && (done || sentenceEnd > start) &&
      <QuoteText style={style} base={start} text={text.slice(start, done ? text.length : sentenceEnd)}
        visible={(done ? text.length : end) - start} />}
  </>;
}
