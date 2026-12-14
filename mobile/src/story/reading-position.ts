import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import type { BookId } from './books';
import type { Progress } from './engine';
import { useLibrary } from './library';

// The run identity prevents a late background write from moving a new scene backwards.
export function useReadingPosition(id: BookId, progress: Progress, choices: boolean, getOffset: () => number | null) {
  const { change } = useLibrary();
  const { run } = progress;
  const [initial] = useState(progress);
  const resume = initial.run === run ? initial.cursor : undefined;
  const [active, setActive] = useState(true);
  const typing = useRef({ run, end: resume?.end ?? 0 });
  const open = useRef(choices);
  const onPosition = useCallback((end: number) => { typing.current = { run, end }; }, [run]);
  useEffect(() => { open.current = choices; }, [choices]);

  useFocusEffect(useCallback(() => {
    const save = () => {
      const offset = getOffset();
      if (offset === null || typing.current.run !== run) return;
      const { end } = typing.current;
      const choices = open.current;
      change(id, p => {
        if (!p) return initial;
        if (p.run !== run || (p.cursor?.end === end && p.cursor.offset === offset && p.cursor.choices === choices)) return p;
        return { ...p, cursor: { end, choices, offset } };
      });
    };
    const timer = setInterval(save, 1000);
    const sub = AppState.addEventListener('change', state => {
      setActive(state === 'active');
      if (state !== 'active') save();
    });
    return () => { clearInterval(timer); sub.remove(); save(); };
  }, [id, change, getOffset, run, initial]));
  return { resume, onPosition, active };
}
