import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const products = ['lastsignal', 'ryta', 'thelab'].map(name => 'games.theblack.projectt.' + name);
for (const locale of ['ko-KR', 'ja-JP']) {
  const root = new URL('../store/' + locale + '/', import.meta.url);
  const read = path => readFileSync(new URL(path, root), 'utf8').trim();
  const check = (file, width, height, maxBytes = 8 * 1024 * 1024) => {
    const png = readFileSync(new URL(file, root));
    assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', file);
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [width, height], file);
    assert.equal(png[24], 8, file);
    assert.equal(png[25], 2, file + ' must be RGB without alpha');
    assert.ok(png.length <= maxBytes, file);
  };
  check('google-play/icon.png', 512, 512, 1024 * 1024);
  check('google-play/feature.png', 1024, 500);
  if (locale === 'ko-KR') {
    check('launch/android.png', 1080, 1920);
    check('launch/iphone.png', 1320, 2868);
  }
  for (const [dir, w, h, min, max] of [
    ['app-store/iphone/', 1320, 2868, 1, 10],
    ['google-play/phone/', 1080, 1920, 4, 8],
  ]) {
    const files = readdirSync(new URL(dir, root)).filter(name => name.endsWith('.png'));
    assert.ok(files.length >= min && files.length <= max, dir);
    for (const name of files) check(dir + name, w, h);
    console.log(locale, dir, files.length, w, h);
  }
  const [title, ...sections] = read('listing.md').split(/^## /m);
  const fields = Object.fromEntries(sections.map(s => [s.split('\n')[0], s.slice(s.indexOf('\n')).trim()]));
  fields.name = title.replace(/^# /, '').trim();
  const japaneseKeys = {
    "App Store 부제": "App Store サブタイトル",
    "App Store 홍보 문구": "App Store プロモーション用テキスト",
    "App Store 키워드": "App Store キーワード",
    "Google Play 간단한 설명": "Google Play 簡単な説明",
    "공통 상세 설명": "詳細説明"
  };
  if (locale === 'ja-JP') {
    assert.doesNotMatch(read('listing.md') + read('products.tsv'), /\p{Script=Hangul}/u);
  }
  for (const [key, limit] of Object.entries({
    name: 30, 'App Store 부제': 30, 'App Store 홍보 문구': 170, 'App Store 키워드': 100,
    'Google Play 간단한 설명': 80, '공통 상세 설명': 4000,
  })) {
    const value = fields[locale === 'ja-JP' ? japaneseKeys[key] ?? key : key];
    assert.ok(value, key);
    const length = key === 'App Store 키워드' ? Buffer.byteLength(value) : [...value].length;
    assert.ok(length <= limit, key);
    console.log(locale, key, length, '/', limit);
  }
  const rows = read('products.tsv').split('\n').slice(1).map(line => line.split('\t'));
  assert.deepEqual(rows.map(row => row[0]), products);
  for (const [, name, description] of rows) {
    assert.ok(name && name.length <= 30 && description && description.length <= 45, name);
  }
}
