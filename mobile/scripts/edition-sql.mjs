// Only stage reviewed data. Do not overwrite a previous draft or change the live catalog.
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { matchCard, validateCard, validatePack } from '../src/story/pack.ts';
import { localized } from '../src/story/locale.ts';

const [id, locale, dir = 'dist/multilingual'] = process.argv.slice(2);
const read = file => JSON.parse(readFileSync(dir + '/' + file, 'utf8'));
const entry = read('public/catalog.json').find(c => c.id === id);
if (!entry || !['ko','ja','en'].includes(locale)) throw Error('Check title and locale');
const path = id + '/' + entry.version;
const full = validatePack(read('private/' + path + '/pack.json'));
const demo = validatePack(read('public/' + path + '/preview.json'), true);
if (locale !== 'ko' && !(entry.translations?.[locale] && full.book.translations?.[locale] && demo.book.translations?.[locale])) throw Error('Missing edition');
const clean = p => JSON.parse(JSON.stringify(p, (key, value) => key === 'translations' ? undefined : value));
const hash = createHash('sha256').update(JSON.stringify(clean(full))).digest('hex');
const card = validateCard(clean(localized(entry, locale)));
const preview = matchCard(card, validatePack(clean(localized(demo, locale)), true));
const payload = matchCard(card, validatePack(clean(localized(full, locale))));
const quote = value => "'" + JSON.stringify(value).replaceAll("'", "''") + "'::jsonb";
console.log(`insert into story_editor.editions(story_id,source_version,locale,source_sha256,listing,preview,payload)
values ('${card.id}',${card.version},'${locale}','${hash}',${quote(card)},${quote(preview)},${quote(payload)})
on conflict do nothing returning story_id,source_version,locale,source_sha256;`);
