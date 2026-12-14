export type Note = { id: string; body: string; quote: string; updated: number; anchor?: string; pen?: Pen };
export const notesKey = (bookId: string) => 'project-t.notes.v1.' + bookId;

export function readNotes(raw: string | null): Note[] {
  if (raw === null) return [];
  const list = JSON.parse(raw);
  if (!Array.isArray(list) || list.some(n => !n || typeof n.id !== 'string' ||
    typeof n.body !== 'string' || typeof n.quote !== 'string' || !Number.isFinite(n.updated))) {
    throw new Error('Invalid notes');
  }
  return list;
}

export function saveNote(notes: Note[], draft: Note, now = Date.now()) {
  const body = draft.body.trim();
  if (!body && !draft.quote.trim()) return notes;
  const id = draft.id || String(now);
  return [{ ...draft, body, id, updated: now }, ...notes.filter(n => n.id !== id)];
}

export type Citation = { anchor: string; quote: string };
export const pens = {
  yellow: ['#f4cc5375', '#e9bd444d'],
  mint: ['#57c5a45c', '#56d6a944'],
  pink: ['#ef909268', '#ff8f994a'],
};
export type Pen = keyof typeof pens;
export function highlight(pen: Pen | undefined, dark: boolean) {
  return pen && Object.hasOwn(pens, pen) ? pens[pen][dark ? 1 : 0] : undefined;
}

// Older notes only stored words. Repeated words alone cannot identify a passage.
export function findCitation(note: Pick<Note, 'anchor' | 'quote'>, targets: ReadonlyMap<string, { quote: string }>) {
  if (!note.quote) return;
  if (note.anchor) return targets.get(note.anchor)?.quote === note.quote ? note.anchor : undefined;
  let found: string | undefined;
  for (const [key, target] of targets) {
    if (target.quote !== note.quote) continue;
    if (found) return;
    found = key;
  }
  return found;
}

export function lineOffset(lines: readonly { text: string; y: number }[], text: string, offset: number) {
  // Native layouts may trim spaces and line endings when wrapping Korean text.
  const count = text.slice(0, offset).replace(/\s/g, '').length;
  let consumed = 0;
  for (const line of lines) {
    consumed += line.text.replace(/\s/g, '').length;
    if (consumed > count) return line.y;
  }
  return 0;
}

export function latestDistance(bottom: number, clearance: number, height: number, offset: number) {
  return Math.max(0, bottom + clearance - height - offset);
}
