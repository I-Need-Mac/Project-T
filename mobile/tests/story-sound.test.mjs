import { chapterTrack, repeatEffect } from '../src/story/chapter-audio.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { sceneCue, splitScene, typingSteps } from '../src/story/pacing.ts';

for (const id of ['RYTA', 'theLAB']) {
  test(id + ' effects are bundled and triggered once across reaction breaks', () => {
    const { scenes } = JSON.parse(readFileSync('src/data/' + id + '.json'));
    const registry = readFileSync('src/data/' + id + '.sfx.ts', 'utf8');
    const names = new Set();
    for (const [node, scene] of Object.entries(scenes)) {
      const parts = splitScene(id, node, scene.text);
      const texts = parts ? [parts.before.trimEnd(), parts.after] : [scene.text];
      const triggers = texts.flatMap((text, i) => {
        const cue = sceneCue(scene, text, i > 0);
        if (!cue) return [];
        const steps = typingSteps(text);
        const index = steps.findIndex(step => step.end > cue.at);
        assert.ok(index >= 0, node);
        if (scene.sfxAt) assert.ok(text.startsWith(scene.sfxAt, cue.at));
        return [cue.name];
      });
      assert.deepEqual(triggers, scene.sfx ? [scene.sfx] : [], node);
      if (scene.sfx) names.add(scene.sfx);
    }
    assert.ok(names.size > 0);
    for (const name of names) {
      const path = (name.startsWith('fx_') ? 'Shared' : id) + '/' + name + '.mp3';
      assert.ok(registry.includes('"' + name + '": require("../../assets/audio/' + path + '")'));
      assert.deepEqual(readFileSync('assets/audio/' + path), readFileSync('../Project-T/Assets/Resources/Sound/' + path));
    }
  });
}


const titles = JSON.parse(readFileSync('src/data/music-titles.json'));
for (const id of ['RYTA', 'theLAB']) {
  test(id + ' has a local track on every branch and keeps music through endings', () => {
    const book = JSON.parse(readFileSync('src/data/' + id + '.json'));
    const registry = readFileSync('src/data/' + id + '.sfx.ts', 'utf8');
    const tracks = new Set();
    for (const [node, scene] of Object.entries(book.scenes)) {
      assert.ok(titles[scene.bgm], node);
      tracks.add(scene.bgm);
      assert.equal(chapterTrack(book, { node, history: [] }), scene.bgm);
      assert.equal(chapterTrack(book, { node: 'Ending_0000', history: [{ node }] }), scene.bgm);
    }
    assert.equal(tracks.size, id === 'RYTA' ? 11 : 9);
    for (const track of tracks) {
      const path = id + '/' + track + '.mp3';
      assert.ok(registry.includes('"' + track + '": require("../../assets/audio/' + path + '")'));
      assert.deepEqual(readFileSync('assets/audio/' + path), readFileSync('../Project-T/Assets/Resources/Sound/' + path));
    }
  });
}
test('shared scenes retain the chapter and consecutive takes are suppressed', () => {
  const lab = JSON.parse(readFileSync('src/data/theLAB.json'));
  assert.equal(chapterTrack(lab, { node: 'Story_0233', history: [{ node: 'Story_0650' }] }), 'bgm_lab_09');
  assert.equal(chapterTrack(lab, { node: 'Story_0233', history: [{ node: 'Story_0217' }] }), 'bgm_lab_02');
  const book = { scenes: { a: { sfx: 'fx_cloth' }, b: { sfx: 'fx_cloth2' }, c: { sfx: 'fx_ball' } } };
  assert.ok(repeatEffect(book, { node: 'b', history: [{ node: 'a' }] }));
  assert.ok(!repeatEffect(book, { node: 'c', history: [{ node: 'a' }] }));
});

import { startMusic } from '../src/story/music-start.ts';

test('cold entry retries a missed play after loading and stops checking on success', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let attempts = 0;
  const player = { playing: false, isLoaded: false, loop: false, play() { attempts++; } };
  const stop = startMusic(player);
  assert.equal(player.loop, true);
  t.mock.timers.tick(250);
  assert.equal(attempts, 1);
  player.isLoaded = true;
  for (let i = 0; i < 3; i++) t.mock.timers.tick(250);
  assert.equal(attempts, 2);
  player.playing = true;
  t.mock.timers.tick(250);
  player.playing = false;
  for (let i = 0; i < 8; i++) t.mock.timers.tick(250);
  assert.equal(attempts, 2);
  stop();
  startMusic(player)();
  t.mock.timers.tick(250);
  assert.equal(attempts, 3);
});
