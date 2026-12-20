


export const languages = { ko: '한국어', ja: '日本語', en: 'English' }         ;



// Enumerate only display strings. Locale data can never replace a rule, ID, SKU, or file path.
export function visitCopy(p             , visit                                         ) {
  const field = copyFields(visit);
  field(p.title, 'title', ['name', 'description']);
  field(p.store, 'store', ['genre', 'hook', 'intro', 'question']);
  if (!('book' in p)) return;
  visitBookCopy(p.book, visit);
  for (const [id, cue] of Object.entries(p.cues)) field(cue, 'cues.' + id, ['0', '1', '2']);
  for (const [id, a] of Object.entries(p.assets)) field(a, 'assets.' + id, ['song']);
}


function copyFields(visit       ) {
  return                   (obj   , prefix        , keys                      ) => {
    for (const key of keys) {
      const value = obj[key];
      if (typeof value === 'string' && value.trim()) {
        const next = visit(prefix + '.' + key, value);
        if (next !== value) obj[key] = next                 ;
      }
    }
  };
}

export function visitBookCopy(book              , visit       ) {
  const field = copyFields(visit);
  for (const [id, scene] of Object.entries(book.scenes)) {
    const prefix = 'book.scenes.' + id;
    if (scene.image) {
      const caption = visit(prefix + '.imageCaption', scene.imageCaption ?? '');
      if (caption) scene.imageCaption = caption;
    }
    field(scene, prefix, ['text', 'imageAfter', 'sfxAt', 'toast']);
    scene.choices.forEach((c, i) => field(c, prefix + '.choices.' + i, ['text']));
  }
  for (const [id, ending] of Object.entries(book.endings)) field(ending, 'book.endings.' + id, ['title', 'text']);
  for (const [id, item] of Object.entries(book.items)) {
    const prefix = 'book.items.' + id;
    field(item, prefix, ['name', 'description']);
    item.details?.forEach((block, i) => {
      const part = prefix + '.details.' + i;
      if (block.type === 'text') field(block, part, ['text']);
      if (block.type === 'image') field(block, part, ['caption']);
      if (block.type === 'audio') field(block, part, ['label']);
    });
  }
}

export function localized                       (source   , language               )    {
  if (language === 'ko' || !source.translations?.[language]) return source;
  const copy = source.translations[language] ;
  const body = 'book' in source ? (source        ).book.translations?.[language] : undefined;
  if ('book' in source && !body) return source;
  const result = JSON.parse(JSON.stringify(source, (key, value) => key === 'translations' ? undefined : value))     ;
  visitCopy(result, (key, value) => {
    const translated = body?.[key] ?? copy[key];
    return typeof translated === 'string' && translated.trim() ? translated : value;
  });
  return result;
}

// A saved reaction is the displayed label. Map its ordinal, never replay a random outcome.
export function translateProgress(pack      , language               , progress          )           {
  const reaction =                                                (part   )    => {
    if (!part.reaction) return part;
    const k = part.node.slice(6), cue = pack.cues[k];
    if (!cue) return part;
    const label = (lang               , i        ) =>
      (lang !== 'ko' && pack.book.translations?.[lang]?.['cues.' + k + '.' + i]) || cue[i];
    const index = [1, 2].find(i => (Object.keys(languages)                   ).some(l => label(l, i) === part.reaction));
    return index ? { ...part, reaction: label(language, index) } : part;
  };
  const run = reaction(progress.run);
  return { ...progress, cursor: undefined, run: { ...run, history: run.history.map(reaction) } };
}
