// Offline editorial reader. Contains paid text: write only to a private folder.
import { readFileSync, writeFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { localized } from '../src/story/locale.ts';
const root = 'dist/multilingual';
const read = path => JSON.parse(readFileSync(root + '/' + path));
const books = {};
for (const {id, version} of read('public/catalog.json')) {
  const dir = 'private/' + id + '/' + version;
  const pack = read(dir + '/pack.json');
  const images = {};
  for (const s of [...Object.values(pack.book.scenes), ...Object.values(pack.book.endings)]) {
    if (!s.image || images[s.image]) continue;
    const file = pack.assets[s.image].file;
    images[s.image] = 'data:image/' + file.split('.').pop().replace('jpg', 'jpeg') + ';base64,' + readFileSync(root + '/' + dir + '/' + file).toString('base64');
  }
  const editions = {};
  for (const lang of ['ko', 'ja', 'en']) {
    const {title, store, book, cues} = localized(pack, lang);
    const {translations, ...content} = book;
    editions[lang] = {title, store, book: content, cues};
  }
  books[id] = {images, editions};
}
const engine = stripTypeScriptTypes(readFileSync('src/story/engine.ts', 'utf8')).replaceAll('export function', 'function');
const template = readFileSync('scripts/review-locales.html', 'utf8');
writeFileSync(root + '/private/reader.html', template.replace('/*ENGINE*/', () => engine)
  .replace('/*EDITIONS*/', () => JSON.stringify(books).replaceAll('<', '\\u003c')));
