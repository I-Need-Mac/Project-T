import { settingsCopy } from './settings-copy';
import { useLibrary } from './library';
import { createContext, memo, useContext, useEffect, useLayoutEffect, useMemo, useRef, type ComponentRef, type ReactNode } from 'react';
import { Platform, Text, type StyleProp, type TextStyle } from 'react-native';
import { quoteSegments } from './pacing';
import { highlight, lineOffset, type Citation, type Note } from './notes';

export type Target = { quote: string; locate: (receive: (y: number) => void) => void };
export type QuoteTools = {
  open: (citation: Citation) => void; targets: Map<string, Target>;
  marks: Map<string, Note>; focus: string; dark: boolean;
};
export const QuoteContext = createContext<QuoteTools | null>(null);
export const PassageContext = createContext('');

const Sentence = memo(function Sentence({ value, anchor, tools, locate, hint }: {
  value: string; anchor: string; tools: QuoteTools; locate: Target['locate']; hint: string;
}) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const span = useRef<ComponentRef<typeof Text>>(null);
  const quote = value.trim();
  const mark = tools.marks.get(anchor);
  const color = highlight(mark?.quote === quote ? mark.pen : undefined, tools.dark);
  const focused = tools.focus === anchor;
  const targets = tools.targets;
  useLayoutEffect(() => {
    targets.set(anchor, { quote, locate: Platform.OS === 'web'
      ? receive => span.current?.measureInWindow((_, y) => receive(y)) : locate });
    return () => { targets.delete(anchor); };
  }, [anchor, quote, locate, targets]);
  function cancel() {
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = null;
  }
  useEffect(() => cancel, [value]);
  const open = () => tools.open({ anchor, quote });
  const gesture = Platform.OS === 'web' ? {
    onPointerDown: (event: { button: number }) => {
      cancel();
      if (event.button === 0) timer.current = setTimeout(open, 500);
    },
    onPointerLeave: cancel, onPointerCancel: cancel, onPointerUp: cancel,
  } : { onLongPress: open };
  const prefix = value.length - value.trimStart().length;
  return <>{value.slice(0, prefix)}<Text ref={span} {...gesture} style={{ backgroundColor: focused ? highlight('yellow', tools.dark) : color,
    textDecorationLine: focused ? 'underline' : 'none' }} accessibilityHint={hint}>{quote}</Text>{value.slice(prefix + quote.length)}</>;
});

export function QuoteText({ text, visible = text.length, style, whole = false, part = 'body', base = 0 }: {
  text: string; visible?: number; style: StyleProp<TextStyle>; whole?: boolean; part?: string; base?: number;
}) {
  const hint = settingsCopy[useLibrary().prefs.language].quoteHint;
  const tools = useContext(QuoteContext);
  const passage = useContext(PassageContext);
  const root = useRef<ComponentRef<typeof Text>>(null);
  const lines = useRef<readonly { text: string; y: number }[]>([]);
  const segments = useMemo(() => {
    if (!tools) return;
    let offset = 0;
    return quoteSegments(text, text.length, whole).map(({ value }) => {
      const start = offset;
      offset += value.length;
      const locate = (receive: (y: number) => void) => root.current?.measureInWindow((_, y) =>
        receive(y + lineOffset(lines.current, text, start)));
      return { value, start, anchor: JSON.stringify([passage, part, base + start + value.length - value.trimStart().length]), locate };
    });
  }, [text, whole, tools, passage, part, base]);
  let content: ReactNode = text.slice(0, visible);
  if (tools && segments) {
    content = segments.map(({ value, start, anchor, locate }) => {
      if (start >= visible) return null;
      const shown = value.slice(0, visible - start);
      return shown.trim() && shown.trimEnd() === value.trimEnd()
        ? <Sentence key={anchor} hint={hint} value={shown} anchor={anchor} tools={tools} locate={locate} /> : shown;
    });
  }
  return <Text ref={root} style={style} selectable={!tools && visible === text.length}
    onTextLayout={tools && Platform.OS !== 'web' ? e => { lines.current = e.nativeEvent.lines; } : undefined}>
    {content}{visible < text.length && <Text style={{ color: 'transparent' }} accessible={false}>{text.slice(visible)}</Text>}
  </Text>;
}
