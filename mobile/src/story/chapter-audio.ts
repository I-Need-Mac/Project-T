import type { Book, Run } from './engine';

// Endings have no resource row. Keep the last scene's music on the ending page.
export function chapterTrack(book: Book, run: Run) {
  const current = book.scenes[run.node];
  const previous = run.history[run.history.length - 1];
  if (previous && book.inheritMusic?.[run.node]?.includes(previous.node)) {
    return book.scenes[previous.node].bgm ?? null;
  }
  return (current ?? (previous && book.scenes[previous.node]))?.bgm ?? null;
}

// Avoid repeating identical foley at a transition, including alternate takes of the same sound.
export function repeatEffect(book: Book, run: Run) {
  const effect = book.scenes[run.node]?.sfx;
  const previous = run.history[run.history.length - 1];
  if (!effect || !previous) return false;
  const last = book.scenes[previous.node]?.sfx;
  return last?.replace(/2$/, '') === effect.replace(/2$/, '');
}
