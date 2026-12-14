import { needsPack } from './downloads';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { books, bookIds, type BookId } from './books';
import { restore, type Progress } from './engine';

import { appearance, defaults, loadPreferences, readingSpeeds, type Preferences } from './preferences';

const Appearance = createContext(appearance(defaults));
export const useAppearance = () => useContext(Appearance);
const prefsKey = 'project-t.preferences.v1';
type Shelf = Partial<Record<BookId, Progress>>;
type Change = (id: BookId, update: (previous?: Progress) => Progress, onSaved?: (saved: Progress) => void) => void;
const Library = createContext<{ deferred: ReadonlySet<string>; shelf: Shelf; ready: boolean; issue: string; change: Change; speed: typeof readingSpeeds[number]; prefs: Preferences; theme: ReturnType<typeof appearance>; configure: (patch: Partial<Preferences>) => void } | null>(null);
const key = (id: BookId) => 'project-t.v1.' + id;

export function LibraryProvider({ children }: { children: ReactNode }) {
  const [shelf, setShelf] = useState<Shelf>({});
  const [prefs, setPrefs] = useState(defaults);
  const latest = useRef(defaults);
  const speed = readingSpeeds.find(s => s.id === prefs.speed) ?? readingSpeeds[1];
  const theme = useMemo(() => appearance(prefs), [prefs]);
  const [ready, setReady] = useState(false);
  const [issue, setIssue] = useState('');
  const current = useRef<Shelf>({});
  const [pendingSlots, setPendingSlots] = useState<Set<string>>(() => new Set());
  const deferred = useRef(new Map<string, unknown>());
  const writes = useRef(Promise.resolve());
  useEffect(() => {
    let active = true;
    async function load() {
      const loaded: Shelf = {};
      let warning = '';
      const saved = loadPreferences(await AsyncStorage.getItem(prefsKey),
        await AsyncStorage.getItem('project-t.settings.reading-speed'));
      if (active) { latest.current = saved; setPrefs(saved); }
      for (const id of bookIds) {
        const raw = await AsyncStorage.getItem(key(id));
        if (!raw) continue;
        try {
          const slot = JSON.parse(raw);
          const progress = books[id] && restore(books[id], slot);
          if (!progress && needsPack(id)) {
            // The paid node may be missing until the device finishes a re-download.
            deferred.current.set(id, slot);
            continue;
          }
          if (!progress) throw new Error('invalid slot');
          loaded[id] = progress;
        } catch {
          warning = '일부 저장 기록을 읽을 수 없습니다.';
        }
      }
      if (active) { setPendingSlots(new Set(deferred.current.keys())); current.current = loaded; setShelf(loaded); setIssue(warning); setReady(true); }
    }
    load().catch(() => { if (active) setIssue('저장소를 열 수 없습니다. 앱을 다시 열어 주세요.'); });
    return () => { active = false; };
  }, []);
  const change = useCallback<Change>((id, update, onSaved) => {
    let previous = current.current[id];
    if (deferred.current.has(id)) {
      const saved = restore(books[id], deferred.current.get(id));
      if (!saved) return;
      deferred.current.delete(id);
      setPendingSlots(new Set(deferred.current.keys()));
      previous = saved;
    }
    const next = update(previous);
    if (current.current[id] === next) return;
    current.current = { ...current.current, [id]: next };
    setShelf(current.current);
    writes.current = writes.current.then(async () => {
      try { await AsyncStorage.setItem(key(id), JSON.stringify(next)); }
      catch { setIssue('진행 상황을 저장하지 못했습니다. 기기의 저장 공간을 확인해 주세요.'); return; }
      onSaved?.(next);
    });
  }, []);
  const configure = useCallback((patch: Partial<Preferences>) => {
    const next = { ...latest.current, ...patch };
    latest.current = next;
    setPrefs(next);
    writes.current = writes.current.then(async () => {
      if (latest.current !== next) return;
      try { await AsyncStorage.setItem(prefsKey, JSON.stringify(next)); }
      catch { setIssue('설정을 저장하지 못했습니다.'); }
    });
  }, []);
  return <Library.Provider value={{ deferred: pendingSlots, shelf, ready, issue, change, speed, prefs, theme, configure }}>
    <Appearance.Provider value={theme}>{children}</Appearance.Provider>
  </Library.Provider>;
}

export function useLibrary() {
  const state = useContext(Library);
  if (!state) throw new Error('Missing library');
  return state;
}
