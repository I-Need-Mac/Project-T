import { parseSet, inputValue, validId, variableId,                                                   } from './variables.js';













































// The history already contains the scene and reaction. Store just one inventory snapshot.




// Only exposed possessions and stackable items belong in the bag. Currency and
// repeat masks remain available to the story even in older packs marked visible.
export function visibleInventory(book      , inventory           ) {
  return Object.entries(inventory).flatMap(([id, amount]) => {
    const item = book.items[id];
    if (item?.visible !== true || !item.name.trim() || amount <= 0 ||
        (item.kind !== 0 && item.kind !== 1)) return [];
    return [{ id, name: item.name, description: item.description, image: item.image, count: item.kind === 1 ? amount : null }];
  });
}

// Pack declaration order determines the primary currency in the header.
export function currencyBalances(book      , inventory           ) {
  return Object.entries(book.items).flatMap(([id, item]) => item.kind === 2
    ? [{ id, name: item.name, image: item.image, amount: inventory[id] ?? 0 }]
    : []);
}

// Apply the same visibility and net-quantity rules to choice previews and actual changes.
function inventoryChanges(book      , before           , after           , ids             ) {
  return [...ids].flatMap(id => {
    const item = book.items[id];
    const delta = (after[id] ?? 0) - (before[id] ?? 0);
    if (!delta || !item?.name.trim() ||
        !(item.kind === 2 || (item.visible && (item.kind === 0 || item.kind === 1)))) return [];
    return [{ id, name: item.name, image: item.image, delta }];
  }).sort((a, b) => a.delta - b.delta);
}

export function canInspectGain(book      , inventory           , { id, delta }                               ) {
  const item = book.items[id];
  return delta > 0 && inventory[id] > 0 && item?.visible === true && (item.kind === 0 || item.kind === 1)
    && !!item.details?.length;
}

export function acquisitionNotices(book      , before     , after     ) {
  if (after.turns <= before.turns) return [];
  // An item disappears from inventory when its last unit is spent.
  const ids = new Set([...Object.keys(before.inventory), ...Object.keys(after.inventory)]);
  return inventoryChanges(book, before.inventory, after.inventory, ids);
}

function enter(book      , node        , inventory           , turns        , history            = [])      {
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
  const assignment = parseSet(book.scenes[node]?.text ?? '')?.assignment;
  return { node, inventory: updated, turns, history, ...(assignment && { assignment }) };
}

// Replay only deterministic entry changes. A shared scene can appear on both sides of a decision.
export function historyScenes(book      , history           , render                                                                           ) {
  let inventory            = {};
  const globals          = {};
  return history.map(({ node, assignment }, index) => {
    if (book.scenes[node].changes.length) inventory = enter(book, node, inventory, index).inventory;
    const scene = render(inventory, globals, assignment).scenes[node];
    if (assignment) globals[assignment[0]] = assignment[1];
    return scene;
  });
}

export function start(book      , endings           = [], entry = book.start ?? 'Story_0000')           {
  const excerpt = entry !== (book.fullStart ?? book.start ?? 'Story_0000');
  return { important: null, run: enter(book, entry, {}, 0), endings, ...(excerpt && { excerpt }) };
}

// Assignments stay with the passage that made them. Rewinding truncates the same log.
export function storyGlobals(history           )          {
  const values          = {};
  for (const { assignment } of history) if (assignment) values[assignment[0]] = assignment[1];
  return values;
}

export function assignVariable(progress          , id        , value        )           {
  const clean = inputValue(value);
  if (!validId(id) || !clean || progress.run.assignment) return progress;
  const assignment             = [variableId(id), clean];
  const next = { ...progress, run: { ...progress.run, assignment } };
  delete next.cursor;
  return next;
}

// A detached sample must not skip the real prologue or carry sample-only items into it.
export function openFull(book      , saved           ) {
  return saved && !saved.excerpt ? saved : start(book, saved?.endings);
}

export function meets(book      , inventory           , rule             ) {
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

export function options(book      , run     ) {
  return (book.scenes[run.node]?.choices ?? []).flatMap(choice => {
    const enabled = choice.kind === 'Normal' || meets(book, run.inventory, choice.gate);
    return !enabled && choice.kind === 'Hidden' ? [] : [{ choice, enabled }];
  });
}

function outcomes(book      , run     , choice        ) {
  const index = Number(meets(book, run.inventory, choice.first)) +
    2 * Number(meets(book, run.inventory, choice.second));
  return choice.results[index];
}

// Preview only changes shared by all possible rolls, without consuming randomness.
export function choiceChanges(book      , run     , choice        ) {
  if (choice.secret) return [];
  const results = outcomes(book, run, choice);
  const first = book.scenes[results[0]?.[0]]?.changes;
  if (!first?.length) return [];
  const inventories = results.map(([node]) => enter(book, node, run.inventory, run.turns + 1).inventory);
  const ids = new Set(first.map(([id]) => id));
  return inventoryChanges(book, run.inventory, inventories[0], ids)
    .filter(({ id }) => inventories.every(inv => (inv[id] ?? 0) === (inventories[0][id] ?? 0)));
}

export function choose(book      , progress          , id        , roll = Math.random())           {
  const { run } = progress;
  const selected = options(book, run).find(option => option.choice.id === id);
  if (!selected?.enabled) return progress;
  const { choice } = selected;
  let ticket = Math.floor(roll * 100);
  for (const [node, weight] of outcomes(book, run, choice)) {
    ticket -= weight;
    if (ticket < 0) {
      const isNewEnding = Boolean(book.endings[node]) && !progress.endings.includes(node);
      return {
        ...(progress.excerpt && { excerpt: true }),
        run: enter(book, node, run.inventory, run.turns + 1, [...run.history, { node: run.node, choice: id, ...(run.assignment && { assignment: run.assignment }), ...(run.reaction ? { reaction: run.reaction } : {}) }]),
        important: choice.important ? { index: run.history.length, inventory: run.inventory } : progress.important ?? null,
        ...(isNewEnding && { newEnding: node }),
        endings: isNewEnding ? [...progress.endings, node] : progress.endings,
      };
    }
  }
  throw new Error('Invalid choice weights: ' + id);
}

export function rewindImportant(progress          )           {
  const { important, run, newEnding, ...rest } = progress;
  if (!important) return progress;
  const { index, inventory } = important;
  const entry = run.history[index];
  if (!entry) return progress;
  const endings = newEnding === run.node ? rest.endings.filter(id => id !== newEnding) : rest.endings;
  return { ...rest, endings, important: null, cursor: { end: 0, offset: 0, choices: true }, run: {
    node: entry.node, ...(entry.assignment && { assignment: entry.assignment }), ...(entry.reaction && { reaction: entry.reaction }), inventory,
    turns: run.turns - (run.history.length - index), history: run.history.slice(0, index),
  } };
}

// Old saves have the chosen destinations in order. Replay their changes without rerolling.
function savedDecision(book      , run     , saved                             )                  {
  if (saved === null) return null;
  let index = saved === undefined ? run.history.length - 1 : saved.index;
  if (saved === undefined) {
    while (index >= 0) {
      const h = run.history[index];
      if (book.scenes[h.node].choices.some(c => c.id === h.choice && c.important)) break;
      index--;
    }
  }
  const entry = run.history[index];
  if (!Number.isSafeInteger(index) || !entry || run.history.length - index > run.turns ||
      !book.scenes[entry.node].choices.some(c => c.id === entry.choice && c.important)) return null;
  if (saved !== undefined) return validInventory(book, saved.inventory) ? { index, inventory: saved.inventory } : null;
  if (run.history.length !== run.turns) return null;
  let inventory            = {};
  for (let i = 0; i <= index; i++) inventory = enter(book, run.history[i].node, inventory, i).inventory;
  return { index, inventory };
}

function validInventory(book      , inventory           ) {
  return !!inventory && typeof inventory === 'object' && !Array.isArray(inventory) &&
    Object.entries(inventory).every(([k, n]) => Object.hasOwn(book.items, k) && Number.isSafeInteger(n) && n >= 0);
}

export function restore(book      , value         )                  {
  if (!value || typeof value !== 'object') return null;
  const record = value                     ;
  function validAssignment(pair             ) {
    return pair === undefined || (Array.isArray(pair) && pair.length === 2 && typeof pair[0] === 'string'
      && validId(pair[0]) && !!inputValue(pair[1]) && inputValue(pair[1]) === pair[1]);
  }
  function valid(run         )             {
    if (!run || typeof run !== 'object') return false;
    const r = run       ;
    return typeof r.node === 'string' && (Object.hasOwn(book.scenes, r.node) || Object.hasOwn(book.endings, r.node)) &&
      Number.isSafeInteger(r.turns) && r.turns >= 0 && Boolean(r.inventory) &&
      validAssignment(r.assignment) && Array.isArray(r.history) && r.history.every(p => p && validAssignment(p.assignment) && book.scenes[p.node]?.choices.some(c => c.id === p.choice)) &&
      validInventory(book, r.inventory);
  }
  if (!valid(record.run) || !Array.isArray(record.endings)) return null;
  const cursor = record.cursor;
  const hasCursor = cursor && Number.isSafeInteger(cursor.end) && cursor.end >= 0 &&
    Number.isFinite(cursor.offset) && typeof cursor.choices === 'boolean';
  return {
    ...(hasCursor && { cursor }),
    ...(record.excerpt === true && { excerpt: true }),
    // Older saves cannot distinguish a first discovery from a repeat.
    ...(record.newEnding === record.run.node && Object.hasOwn(book.endings, record.newEnding) && { newEnding: record.newEnding }),
    run: record.run,
    important: savedDecision(book, record.run, record.important),
    endings: record.endings.filter(id => Object.hasOwn(book.endings, id)),
  };
}

// Breadth-first search backwards from all possible stops. Branch conditions
// can change en route, so the remaining distance is an estimate.
export function readingMeter(book      , stops = Object.keys(book.endings)) {
  const parents = new Map                     ();
  for (const [id, scene] of Object.entries(book.scenes)) {
    for (const choice of scene.choices) for (const outcomes of choice.results) {
      for (const [next, weight] of outcomes) {
        if (weight <= 0) continue;
        if (!parents.has(next)) parents.set(next, new Set());
        parents.get(next) .add(id);
      }
    }
  }
  const queue = [...stops];
  const distance = new Map(queue.map(key => [key, 0]));
  for (const key of queue) {
    for (const parent of parents.get(key) ?? []) {
      if (distance.has(parent)) continue;
      distance.set(parent, distance.get(key)  + 1);
      queue.push(parent);
    }
  }
  return (run     ) => {
    const left = distance.get(run.node);
    if (left === 0) return 100;
    if (left == null) return undefined;
    const visited = new Set(run.history.map(entry => entry.node));
    visited.delete(run.node);
    return 10 * Math.floor(10 * visited.size / (visited.size + left));
  };
}

// Reuse the route graph while the shelf re-renders during reading and downloads.
const shelfMeters = new WeakMap                                       ();

export function shelfPercent(book       , progress           ) {
  if (!book || !progress || progress.excerpt) return undefined;
  let meter = shelfMeters.get(book);
  if (!meter) {
    meter = readingMeter(book);
    shelfMeters.set(book, meter);
  }
  return meter(progress.run);
}
