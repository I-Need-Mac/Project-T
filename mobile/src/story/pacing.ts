import { bundledCues } from '../data/bundled.ts';
import type { BookId } from './books';
import type { Progress, Scene } from './engine';

// Other toast fields contain location or chapter labels, not player instructions.
const helpScenes = new Set(['Story_0010', 'Story_0040', 'Story_0048']);
export function sceneHelp(id: BookId, node: string, scene?: Pick<Scene, 'toast'>) {
  return id === 'LastSignal' && helpScenes.has(node) ? scene?.toast.trim() : undefined;
}

// Offsets in the original prose, independent of the device's font and line wrapping.
export function sentenceEnds(text: string) {
  const ends: number[] = [];
  // A pause inside dialogue ("... 잠깐만요", "그.. 그게") belongs to the next words.
  const boundary = /[。！？]+[」』》）”’]*|[.!?…·]+["'”’」』》)]*(?=\s|$)|["”’」』](?=[ \t]*\n)|\n{2,}/gu;
  let last = 0;
  for (const match of text.matchAll(boundary)) {
    const end = match.index + match[0].length;
    if (!text.slice(last, end).trim()) continue;
    if (/^(?:\.{2,}|[…·]+)$/.test(match[0]) && !/^\s*\n/.test(text.slice(end))) continue;
    ends.push(end);
    last = end;
  }
  if (text.slice(last).trim() || !ends.length) ends.push(text.length);
  else ends[ends.length - 1] = text.length;
  return ends;
}

// Use the same boundaries as the typewriter. Never include its invisible layout reserve.
export function quoteSegments(text: string, visible: number, whole = false) {
  const result = [];
  let from = 0;
  for (const end of whole ? [text.length] : sentenceEnds(text)) {
    if (from >= visible) break;
    const value = text.slice(from, Math.min(visible, end));
    result.push({ value, complete: !!value.trim() && (visible >= end || !text.slice(visible, end).trim()) });
    from = end;
  }
  return result;
}

export type Cue = [before: string, first: string, second: string];
export const cues: Record<BookId, Record<string, Cue>> = bundledCues;

export function splitScene(id: BookId, node: string, text: string, renderedAnchor?: string) {
  const cue = cues[id]?.[node.slice(6)];
  if (!cue || !node.startsWith('Story_')) return;
  const [original, first, second] = cue;
  const anchor = renderedAnchor ?? original;
  const at = text.indexOf(anchor);
  if (at <= 0 || at !== text.lastIndexOf(anchor)) return;
  return {
    before: text.slice(0, at), after: text.slice(at),
    labels: [first, second],
  };
}

// No scene transition, random roll, inventory change or additional turn.
export function reactToScene(p: Progress, reaction: string): Progress {
  const next = { ...p, run: { ...p.run, reaction } };
  delete next.cursor;
  return next;
}

// Time is measured in sentence intervals. A wrap never starts another interval.
export function typingSteps(text: string, imageAt?: number) {
  const steps: { at: number; end: number; sentenceEnd: number }[] = [];
  let start = 0;
  for (const [index, sentenceEnd] of sentenceEnds(text).entries()) {
    const offsets: number[] = [];
    let cursor = start;
    for (const char of text.slice(start, sentenceEnd)) {
      cursor += char.length;
      if (char.trim()) offsets.push(cursor);
    }
    offsets.forEach((end, i) => {
      steps.push({
        at: index + 0.8 * i / Math.max(1, offsets.length - 1),
        end: i === offsets.length - 1 ? sentenceEnd : end,
        sentenceEnd,
      });
    });
    start = sentenceEnd;
  }
  // Give the illustration its own beat without changing character spacing inside a sentence.
  if (imageAt !== undefined) {
    const next = imageAt === 0 ? 0 : steps.findIndex(step => step.end === imageAt) + 1;
    const at = next ? steps[next - 1].at + 0.2 : 0;
    for (let i = next; i < steps.length; i++) steps[i].at += 0.75;
    steps.splice(next, 0, { at, end: imageAt, sentenceEnd: imageAt });
  }
  return steps;
}

// An inserted reaction divides the passage. Only its matching half owns the cue.
export function sceneCue(scene: { sfx?: string; sfxAt?: string } | undefined, content: string, reacted: boolean) {
  if (!scene?.sfx) return;
  const at = scene.sfxAt ? content.indexOf(scene.sfxAt) : reacted ? -1 : 0;
  if (at >= 0) return { name: scene.sfx, at };
}

// Resolve against the displayed half of a scene, keeping full-text typing and SFX offsets intact.
export function illustrationAt(scene: Pick<Scene, 'text' | 'image' | 'imageOrder' | 'imageAfter'> | undefined, text: string, continued: boolean) {
  if (!scene?.image) return;
  if (scene.imageOrder === 'text-image') return scene.text.endsWith(text) ? text.length : undefined;
  if (scene.imageOrder !== 'text-image-text') return continued ? undefined : 0;
  if (!scene.imageAfter) return;
  const index = text.indexOf(scene.imageAfter);
  return index < 0 ? undefined : index + scene.imageAfter.length;
}
