import { previewNodes } from '../src/story/pack.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cues, typingSteps, sentenceEnds, reactToScene, sceneHelp, splitScene } from '../src/story/pacing.ts';
import { choose, options, restore, start } from '../src/story/engine.ts';
import { access, catalog } from '../src/story/access.ts';

function sentences(text) {
  const ends = sentenceEnds(text);
  return ends.map((end, i) => text.slice(ends[i - 1] ?? 0, end).trim());
}

test('a wrapped sentence is one reveal, preserving quotes, ellipses and line breaks', () => {
  const line = "탁자 위에는 깨끗하게 보관된 조화가 장식되어 있으며,\n소파에는 어떤 '아이'가 앉아 큐브를 맞추고 있습니다.";
  assert.deepEqual(sentences(line + '\n\n"그.. 그게 뭐죠?" 다음 문장이다.'), [line, '"그.. 그게 뭐죠?"', '다음 문장이다.']);
  assert.deepEqual(sentences('“... 정말이야?”\n그는 잠시\n말을 멈췄다.'), ['“... 정말이야?”', '그는 잠시\n말을 멈췄다.']);
  assert.deepEqual(sentences('3.5초. 딱.\n끝.'), ['3.5초.', '딱.', '끝.']);
});

// Exercise the source manuscripts even when the shipped reader is remote-only.
for (const id of ['RYTA', 'theLAB']) {
  const source = JSON.parse(readFileSync('stories/' + id + '.json'));
  const book = JSON.parse(readFileSync('src/data/' + id + '.json'));
  catalog[id] = { ...source.store, free: previewNodes(book, source.store.previewStart, source.store.stops) };
  cues[id] = source.cues;
}

for (const [id, markers] of Object.entries(cues)) {
  const book = JSON.parse(readFileSync(new URL('../src/data/' + id + '.json', import.meta.url)));
  test(id + ' pauses preserve prose, save state, branches and preview access', () => {
    for (const key of Object.keys(markers)) {
      const node = 'Story_' + key;
      const text = book.scenes[node].text;
      const parts = splitScene(id, node, text);
      assert.ok(parts, node);
      assert.equal(parts.before + parts.after, text);
      assert.ok(parts.before.trim() && parts.after.trim());
      assert.equal(new Set(parts.labels).size, 2);
      const p = start(book);
      p.run.node = node;
      for (const label of parts.labels) {
        const next = reactToScene(p, label);
        assert.deepEqual(next.run, { ...p.run, reaction: label });
        assert.deepEqual(restore(book, JSON.parse(JSON.stringify(next))), next);
        assert.equal(access(id, next, false), access(id, p, false));
        for (const { choice, enabled } of options(book, p.run)) {
          if (!enabled) continue;
          const a = choose(book, p, choice.id, .5);
          const b = choose(book, next, choice.id, .5);
          assert.equal(b.run.history.at(-1).reaction, label);
          assert.equal(b.run.reaction, undefined);
          assert.equal(b.run.node, a.run.node);
          assert.deepEqual(b.run.inventory, a.run.inventory);
          assert.deepEqual(b.endings, a.endings);
        }
      }
    }
  });
}

test('typing progresses inside a sentence without extra beats for wrapped lines', () => {
  const text = '문장이 길어서\n다음 줄에 이어집니다. “정말?”';
  const steps = typingSteps(text);
  const before = steps.filter(s => s.at < 1);
  assert.equal(text.slice(0, steps[0].end), '문');
  assert.equal(text.slice(0, before.at(-1).end), text.split(' “')[0]);
  assert.equal(steps[before.length].at, 1);
  assert.equal(steps.at(-1).end, text.length);
  assert.ok(steps.every((s,i) => !i || s.at > steps[i-1].at && s.end > steps[i-1].end));
  assert.deepEqual(typingSteps(text.replace('\n',' ')), steps);
  assert.equal(typingSteps('🌙 밤.')[0].end, 2);
});

test('only the three LastSignal instructions appear as localized reader help', () => {
  for (const node of ['Story_0010', 'Story_0040', 'Story_0048']) {
    assert.equal(sceneHelp('LastSignal', node, { toast: '確認用カセット' }), '確認用カセット');
    assert.equal(sceneHelp('RYTA', node, { toast: 'label' }), undefined);
  }
  assert.equal(sceneHelp('LastSignal', 'Story_0100', { toast: '기록 01' }), undefined);
  assert.equal(sceneHelp('theLAB', 'Story_0407', { toast: '폐쇄 구역' }), undefined);
});
