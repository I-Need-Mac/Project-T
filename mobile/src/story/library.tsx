import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { books, bookIds, type BookId } from './books';
import { restore, type Progress } from './engine';

export const readingSpeeds = [
  { id: 'slow', label: '느리게', ms: 1100 },
  { id: 'normal', label: '보통', ms: 650 },
  { id: 'fast', label: '빠르게', ms: 280 },
  { id: 'instant', label: '한 번에 보기', ms: 0 },
] as const;
type Speed = typeof readingSpeeds[number];
const speedKey = 'project-t.settings.reading-speed';

type Shelf = Partial<Record<BookId, Progress>>;
type Change = (id: BookId, update: (previous?: Progress) => Progress) => void;
const Library = createContext<{ shelf: Shelf; ready: boolean; issue: string; change: Change; speed: Speed; setSpeed: (value: Speed) => void } | null>(null);
const key = (id: BookId) => 'project-t.v1.' + id;

export function LibraryProvider({ children }: { children: ReactNode }) {
  const [shelf, setShelf] = useState<Shelf>({});
  const [speed, updateSpeed] = useState<Speed>(readingSpeeds[1]);
  const [ready, setReady] = useState(false);
  const [issue, setIssue] = useState('');
  const current = useRef<Shelf>({});
  const writes = useRef(Promise.resolve());
  useEffect(() => {
    let active = true;
    async function load() {
      const loaded: Shelf = {};
      let warning = '';
      const savedSpeed = await AsyncStorage.getItem(speedKey);
      if (active) updateSpeed(readingSpeeds.find(option => option.id === savedSpeed) ?? readingSpeeds[1]);
      for (const id of bookIds) {
        const raw = await AsyncStorage.getItem(key(id));
        if (!raw) continue;
        try {
          const progress = restore(books[id], JSON.parse(raw));
          if (!progress) throw new Error('invalid slot');
          loaded[id] = progress;
        } catch {
          warning = '일부 저장 기록을 읽을 수 없습니다.';
        }
      }
      if (active) { current.current = loaded; setShelf(loaded); setIssue(warning); setReady(true); }
    }
    load().catch(() => { if (active) setIssue('저장소를 열 수 없습니다. 앱을 다시 열어 주세요.'); });
    return () => { active = false; };
  }, []);
  const change = useCallback<Change>((id, update) => {
    const previous = current.current[id];
    const next = update(previous);
    if (previous === next) return;
    current.current = { ...current.current, [id]: next };
    setShelf(current.current);
    writes.current = writes.current.then(async () => {
      try { await AsyncStorage.setItem(key(id), JSON.stringify(next)); }
      catch { setIssue('진행 상황을 저장하지 못했습니다. 기기의 저장 공간을 확인해 주세요.'); }
    });
  }, []);
  const setSpeed = (value: Speed) => {
    updateSpeed(value);
    writes.current = writes.current.then(async () => {
      try { await AsyncStorage.setItem(speedKey, value.id); }
      catch { setIssue('읽기 속도를 저장하지 못했습니다.'); }
    });
  };
  return <Library.Provider value={{ shelf, ready, issue, change, speed, setSpeed }}>{children}</Library.Provider>;
}

export function useLibrary() {
  const state = useContext(Library);
  if (!state) throw new Error('Missing library');
  return state;
}
