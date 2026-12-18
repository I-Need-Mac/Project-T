// Emit one transactional statement per title for Supabase MCP execute_sql.
import { readFileSync } from 'node:fs';
import { matchCard, validateCard, validatePack } from '../src/story/pack.ts';

const release = process.env.STORY_RELEASE === 'multilingual' ? 'dist/multilingual/' : 'dist/db-release/';
const read = file => JSON.parse(readFileSync(release + file));
const quote = value => "'" + value.replaceAll("'", "''") + "'";
const json = value => quote(JSON.stringify(value)) + '::jsonb';
const entry = read('public/catalog.json').find(p => p.id === process.argv[2]);
if (!entry) throw new Error('Specify a story ID from the release catalog');
const card = validateCard(entry);
const path = card.id + '/' + card.version + '/';
const demo = matchCard(card, validatePack(read('public/' + path + 'preview.json'), true));
const full = matchCard(card, validatePack(read('private/' + path + 'pack.json')));
console.log(`with updated as (
  insert into public.stories as s (id, version, listing, preview, published)
  values (${quote(card.id)}, ${card.version}, ${json(card)}, ${json(demo)}, true)
  on conflict (id) do update set version = excluded.version,
    listing = excluded.listing, preview = excluded.preview
  where s.version < excluded.version and s.listing #>> '{store,sku}' = excluded.listing #>> '{store,sku}'
  returning id, version
)
insert into public.story_packs (id, version, payload)
select id, version, ${json(full)} from updated
on conflict (id) do update set version = excluded.version, payload = excluded.payload
returning id, version;`);
