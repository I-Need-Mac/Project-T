export type Inventory = Record<string, number>;
export type Rule = [string, 'More' | 'Less' | 'Equal', string];
export type Choice = {
  id: string;
  text: string;
  kind: 'Normal' | 'Hidden' | 'Dimmed';
  gate: Rule | null;
  first: Rule | null;
  second: Rule | null;
  results: [string, number][][];
};
export type Scene = {
  text: string;
  image: string | null;
  toast: string;
  changes: [string, number][];
  choices: Choice[];
};
export type Book = {
  scenes: Record<string, Scene>;
  endings: Record<string, { title: string; text: string; good: boolean }>;
  items: Record<string, { name: string; description: string; kind: number; visible: boolean }>;
};
export type Passage = { node: string; choice: string };
export type Run = { node: string; inventory: Inventory; turns: number; history: Passage[] };
export type Progress = { run: Run; checkpoint: Run | null; endings: string[] };

function enter(book: Book, node: string, inventory: Inventory, turns: number, history: Passage[] = []): Run {
  const updated = { ...inventory };
  for (const [id, delta] of book.scenes[node]?.changes ?? []) {
    const kind = book.items[id].kind;
    if (kind === 3) {
      // RYTA uses four decimal digits for four one-time choices. 9 resets the group.
      const flags = updated[id] ?? 1111;
      updated[id] = delta === 9 ? 1111 : flags;
      if (delta < 0 && Math.floor(flags / -delta) % 10 === 1) updated[id] += delta;
    } else {
      const amount = Math.max(0, (updated[id] ?? 0) + delta);
      if (amount === 0) delete updated[id];
      else updated[id] = kind === 0 ? 1 : amount;
    }
  }
  return { node, inventory: updated, turns, history };
}

export function start(book: Book, endings: string[] = []): Progress {
  return { run: enter(book, 'Story_0000', {}, 0), checkpoint: null, endings };
}

export function meets(book: Book, inventory: Inventory, rule: Rule | null) {
  if (!rule) return false;
  const [id, op, raw] = rule;
  const repeat = book.items[id].kind === 3;
  const amount = inventory[id] ?? (repeat ? 1111 : 0);
  const threshold = Number(raw);
  if (repeat && ['1', '10', '100', '1000'].includes(raw)) {
    return Math.floor(amount / threshold) % 10 === 1;
  }
  if (op === 'More') return amount > threshold;
  if (op === 'Less') return amount < threshold;
  return amount === threshold;
}

export function options(book: Book, run: Run) {
  return (book.scenes[run.node]?.choices ?? []).flatMap(choice => {
    const enabled = choice.kind === 'Normal' || meets(book, run.inventory, choice.gate);
    return !enabled && choice.kind === 'Hidden' ? [] : [{ choice, enabled }];
  });
}

export function choose(book: Book, progress: Progress, id: string, roll = Math.random()): Progress {
  const { run } = progress;
  const selected = options(book, run).find(option => option.choice.id === id);
  if (!selected?.enabled) return progress;
  const { choice } = selected;
  const index = Number(meets(book, run.inventory, choice.first)) +
    2 * Number(meets(book, run.inventory, choice.second));
  let ticket = Math.floor(roll * 100);
  for (const [node, weight] of choice.results[index]) {
    ticket -= weight;
    if (ticket < 0) {
      const ending = Boolean(book.endings[node]);
      return {
        run: enter(book, node, run.inventory, run.turns + 1, [...run.history, { node: run.node, choice: id }]),
        checkpoint: ending ? run : null,
        endings: ending && !progress.endings.includes(node) ? [...progress.endings, node] : progress.endings,
      };
    }
  }
  throw new Error('Invalid choice weights: ' + id);
}

export function restore(book: Book, value: unknown): Progress | null {
  if (!value || typeof value !== 'object') return null;
  const record = value as Partial<Progress>;
  function valid(run: unknown): run is Run {
    if (!run || typeof run !== 'object') return false;
    const r = run as Run;
    return typeof r.node === 'string' && (Object.hasOwn(book.scenes, r.node) || Object.hasOwn(book.endings, r.node)) &&
      Number.isSafeInteger(r.turns) && r.turns >= 0 && Boolean(r.inventory) &&
      Array.isArray(r.history) && r.history.every(p => p && book.scenes[p.node]?.choices.some(c => c.id === p.choice)) &&
      typeof r.inventory === 'object' && !Array.isArray(r.inventory) &&
      Object.entries(r.inventory).every(([k, n]) => Object.hasOwn(book.items, k) && Number.isSafeInteger(n) && n >= 0);
  }
  if (!valid(record.run) || !Array.isArray(record.endings)) return null;
  return {
    run: record.run,
    checkpoint: valid(record.checkpoint) && Object.hasOwn(book.scenes, record.checkpoint.node) ? record.checkpoint : null,
    endings: record.endings.filter(id => Object.hasOwn(book.endings, id)),
  };
}
