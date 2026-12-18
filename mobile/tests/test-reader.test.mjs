import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';

test('only development and internal Supabase builds use the separate test shelf', async () => {
  let index = 0;
  async function load(dev, flag = '', url = '', phone = '') {
    globalThis.__DEV__ = dev;
    process.env.EXPO_PUBLIC_STORY_TEST = flag;
    process.env.EXPO_PUBLIC_STORY_STORE_URL = url;
    process.env.EXPO_PUBLIC_PROJECT_T_PHONE_BUILD = phone;
    return import('../src/story/test-reader.ts?case=' + index++);
  }
  const release = await load(false);
  assert.equal(release.testReader, false);
  assert.equal(release.progressKey('RYTA'), 'project-t.v1.RYTA');
  assert.equal((await load(true, '1', 'https://example.org')).testReader, false);
  for (const mode of [await load(true), await load(false, '1'), await load(false, '', '', 'personal-reader')]) {
    assert.equal(mode.testReader, true);
    assert.notEqual(mode.progressKey('RYTA'), release.progressKey('RYTA'));
    assert.deepEqual(mode.testIds, ['RYTA', 'theLAB', 'LastSignal']);
  }
});

test('internal phone and tablet builds use downloads with no embedded manuscript', () => {
  const { build } = JSON.parse(readFileSync('eas.json'));
  for (const profile of [build.mobile, build.tablet]) {
    assert.equal(profile.distribution ?? build[profile.extends].distribution, 'internal');
    assert.equal(profile.env.EXPO_PUBLIC_STORY_TEST, '1');
  }
  assert.doesNotMatch(readFileSync('src/story/books.ts', 'utf8'), /require\(.*\.json/);
});
