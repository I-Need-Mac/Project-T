import { audioBase, interfaceAudio, subscribeAudio } from './interface-audio';
import { type AudioPlayer, setAudioModeAsync, useAudioPlayer } from 'expo-audio';
import { createContext, useRef, useCallback, useContext, useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { startMusic } from './music-start';
import { tracks, clips } from './media';
import { useLibrary } from './library';
export { musicKeys, musicTitle } from './media';

// Expo exposes native playback controls as property setters.
export function setVolume(player: AudioPlayer, level: number) {
  player.volume = level / 100;
}

// Two players stay mounted. Only a new chapter swaps sources, even when settings change.
function useChapterMusic(track: string | null, enabled: boolean, level: number) {
  const [player, setPlayer] = useState<AudioPlayer | null>(null);
  const left = useAudioPlayer(null, { keepAudioSessionActive: true });
  const right = useAudioPlayer(null, { keepAudioSessionActive: true });
  const current = useRef<AudioPlayer | null>(null);
  const loaded = useRef<string | null>(null);
  const volume = useRef(level);
  const mix = useRef(1);
  const source = track ? tracks[track] : undefined;
  useEffect(() => {
    volume.current = level;
    const active = current.current;
    if (!active) return;
    setVolume(active, level * mix.current);
    setVolume(active === left ? right : left, level * (1 - mix.current));
  }, [level, left, right]);

  useEffect(() => {
    if (!enabled || !track || source == null) {
      if (current.current) { left.pause(); right.pause(); }
      if (!track || source == null) {
        loaded.current = null;
        current.current = null;
      }
      return;
    }
    const previous = current.current;
    if (previous && loaded.current === track) {
      mix.current = 1;
      setVolume(previous, volume.current);
      return startMusic(previous);
    }
    const next = previous === left ? right : left;
    // Start the first song at the chosen level. Only crossfade a playing track.
    const crossfade = previous?.playing;
    next.replace(source);
    setVolume(next, crossfade ? 0 : volume.current);
    const cancelStart = startMusic(next);
    setPlayer(next);
    current.current = next;
    loaded.current = track;
    if (!crossfade) {
      previous?.pause();
      mix.current = 1;
      return cancelStart;
    }
    mix.current = 0;
    const start = performance.now();
    const fade = setInterval(() => {
      const ratio = Math.min(1, (performance.now() - start) / 950);
      mix.current = ratio;
      setVolume(next, volume.current * ratio);
      if (previous) setVolume(previous, volume.current * (1 - ratio));
      if (ratio === 1) {
        clearInterval(fade);
        previous?.pause();
      }
    }, 40);
    return () => { cancelStart(); clearInterval(fade); };
  }, [enabled, track, source, left, right]);
  return enabled && source != null ? player : null;
}

type Sound = {
  musicPlayer: AudioPlayer | null;
  reading: string | null;
  setReading: (key: string | null) => void;
  setPreview: (key: string | null) => void;
  play: (cue: 'choice' | 'inventory') => void;
};
const Audio = createContext<Sound | null>(null);
export function useSound() {
  const audio = useContext(Audio);
  if (!audio) throw new Error('Missing sound provider');
  return audio;
}

export function SoundProvider({ children }: { children: ReactNode }) {
  const { prefs } = useLibrary();
  const [reading, setReading] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const musicPlayer = useChapterMusic(reading ?? preview, ready && prefs.music, prefs.musicLevel);
  const base = useSyncExternalStore(subscribeAudio, audioBase, audioBase);
  const choice = useAudioPlayer(base ? { uri: base + interfaceAudio.choice.file } : null);
  const inventory = useAudioPlayer(base ? { uri: base + interfaceAudio.inventory.file } : null);
  useEffect(() => {
    let active = true;
    void setAudioModeAsync({ playsInSilentMode: true, interruptionMode: 'mixWithOthers',
      shouldPlayInBackground: false })
      .catch(error => console.warn('Audio session setup failed', error))
      .finally(() => { if (active) setReady(true); });
    return () => { active = false; };
  }, []);
  useEffect(() => {
    const level = prefs.effects ? prefs.effectsLevel : 0;
    setVolume(inventory, level);
    setVolume(choice, level);
    if (!prefs.effects) { inventory.pause(); choice.pause(); }
  }, [base, choice, inventory, prefs.effects, prefs.effectsLevel]);
  const play = useCallback<Sound['play']>((cue) => {
    if (!base || !prefs.effects || !prefs.effectsLevel) return;
    const player = cue === 'choice' ? choice : inventory;
    void player.seekTo(0).then(() => player.play()).catch(() => {});
  }, [base, choice, inventory, prefs.effects, prefs.effectsLevel]);
  return <Audio.Provider value={{ musicPlayer, reading, setReading, setPreview, play }}>{children}</Audio.Provider>;
}

// Mounted for the current passage only. Prepare the clip before its first letter is typed.
export function SceneSound({ name, reached }: { name: string; reached: boolean }) {
  const { prefs: { effects, effectsLevel } } = useLibrary();
  const player = useAudioPlayer(clips[name]);
  const consumed = useRef(false);
  useEffect(() => {
    setVolume(player, effects ? effectsLevel : 0);
    if (!effects || !effectsLevel) player.pause();
    if (reached && !consumed.current) {
      consumed.current = true;
      if (effects && effectsLevel) player.play();
    }
  }, [player, reached, effects, effectsLevel]);
  return null;
}
