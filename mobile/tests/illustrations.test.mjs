import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { illustrationAt, sentenceEnds, splitScene, typingSteps } from '../src/story/pacing.ts';

const artwork = readFileSync('src/data/artwork.ts', 'utf8');
const textOnlyEndings = {
  RYTA: new Set(['Ending_1696', 'Ending_1698', 'Ending_1699', 'Ending_1702', 'Ending_1703', 'Ending_1704', 'Ending_1709', 'Ending_1711', 'Ending_1715']),
  theLAB: new Set(['Ending_0001', 'Ending_0003', 'Ending_0007', 'Ending_0011', 'Ending_0014', 'Ending_0015']),
};
const textOnlyScenes = { RYTA: 'Story_2402', theLAB: 'Story_0322' };
for (const id of ['RYTA', 'theLAB']) {
  test(id + ' only keeps registered illustrations on endings that still use them', () => {
    const { scenes, endings } = JSON.parse(readFileSync('src/data/' + id + '.json'));
    const seen = new Set(Object.values(scenes).map(s => s.image));
    for (const node of textOnlyEndings[id]) assert.ok(endings[node]?.text, node);
    for (const [node, { image }] of Object.entries(endings)) {
      if (textOnlyEndings[id].has(node)) { assert.equal(image, undefined, node); continue; }
      assert.ok(image && !seen.has(image), node);
      assert.ok(artwork.includes('"' + image + '": require('), image);
      seen.add(image);
    }
  });
  test(id + ' illustrations appear once at a sentence boundary across reaction breaks', () => {
    const { scenes } = JSON.parse(readFileSync('src/data/' + id + '.json'));
    const textOnly = scenes[textOnlyScenes[id]];
    assert.ok(textOnly?.text);
    assert.equal(textOnly.image, null);
    assert.equal(textOnly.imageOrder, undefined);
    assert.equal(textOnly.imageAfter, undefined);
    const counts = { top: 0, middle: 0, bottom: 0 };
    for (const [node, scene] of Object.entries(scenes)) {
      const { image, text } = scene;
      const at = illustrationAt(scene, text, false);
      if (!image) { assert.equal(at, undefined); continue; }
      assert.ok(artwork.split('export const artworkRatio')[1].includes('"' + image + '": '));
      assert.ok(at === 0 || sentenceEnds(text).includes(at), node + ' ' + at);
      assert.equal(scene.imageOrder, at === 0 ? 'image-text' : at === text.length ? 'text-image' : 'text-image-text');
      counts[at === 0 ? 'top' : at === text.length ? 'bottom' : 'middle']++;
      const parts = splitScene(id, node, text);
      const chunks = parts ? [parts.before.trimEnd(), parts.after] : [text];
      let seen = 0;
      chunks.forEach((chunk, i) => {
        const offset = illustrationAt(scene, chunk, i > 0);
        if (offset === undefined) return;
        seen++;
        assert.ok(offset === 0 || typingSteps(chunk).some(step => step.end === offset), node);
        assert.equal(offset + (i ? text.length - chunk.length : 0), at, node);
      });
      assert.equal(seen, 1, node);
    }
    console.log(id, counts);
  });
}

test('each order gives the illustration its own beat, preserving every typed character', () => {
  const text = '문이 열린다. 그가 서 있다.';
  for (const cut of [0, text.indexOf('.') + 1, text.length]) {
    const steps = typingSteps(text, cut);
    const image = steps.findLastIndex(step => step.end === cut);
    assert.equal(image, cut === 0 ? 0 : typingSteps(text).findIndex(step => step.end === cut) + 1);
    if (image > 0) assert.ok(steps[image - 1].at < steps[image].at);
    if (image < steps.length - 1) assert.ok(steps[image].at < steps[image + 1].at);
    steps.splice(image, 1);
    assert.deepEqual(steps.map(s => s.end), typingSteps(text).map(s => s.end));
  }
});
