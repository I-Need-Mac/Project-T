import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { interpolate, inputValue, inputPassage, storyRenderer } from '../src/story/variables.ts';
import { loadPreferences } from '../src/story/preferences.ts';
import { assignVariable, choose, historyScenes, restore, rewindImportant, start, storyGlobals } from '../src/story/engine.ts';
import { cues, sceneCue, splitScene } from '../src/story/pacing.ts';

test('legacy settings migrate, reject empty input, markup and template injection', () => {
  assert.equal(loadPreferences('{"readerName":"  하늘  "}', null).legacyReaderName, '하늘');
  for (const name of [null, 3, '   ', '{수량}', '가'.repeat(65), 'a\nb', '<b>', '...']) assert.equal(inputValue(name), '');
  assert.equal(inputValue('さくら'), 'さくら');
  assert.equal(inputValue('Anna Lee'), 'Anna Lee');
});

test('replacement is single pass, preserves unknown IDs and handles Korean endings', () => {
  assert.equal(interpolate('{값} {수량} {값} {미정} {constructor}', { 값: '{수량}', 수량: 0 }), '{수량} 0 {수량} {미정} {constructor}');
  for (const [이름, expected] of [['별', '별아! 별이라고, 별이요.'], ['하나', '하나야! 하나라고, 하나요.']])
    assert.equal(interpolate('{이름}(아/야)! {이름}(이)라고, {이름}(이)요.', { 이름 }), expected);
});

test('the LAB addresses the reader but leaves the acorn, ordinary nouns and story IDs intact', () => {
  const source = JSON.parse(readFileSync(new URL('../src/data/theLAB.json', import.meta.url)));
  const book = storyRenderer('theLAB', source, '하늘')({});
  assert.match(book.scenes.Story_0221.text, /하늘님, 저 왔어요/);
  assert.match(book.scenes.Story_0462.text, /하늘\.\n그 이름/);
  assert.match(book.scenes.Story_0620.text, /하늘이라고 할래요/);
  assert.match(book.scenes.Story_0620.text, /도토리를 쥔/);
  assert.equal(book.endings.Ending_0015.title, '하늘이라는 이름');
  assert.match(book.endings.Ending_0015.text, /하늘아!/);
  assert.equal(book.items.Item_dotori.name, '하늘님');
  assert.equal(book.items.Item_acorn.name, '도토리');
  assert.equal(book.endings.Ending_0017.title, '도토리 한 알');
  assert.doesNotMatch(JSON.stringify(book), /도토리님|\{이름\}/);
  assert.match(source.scenes.Story_0221.text, /\{이름\}/);
  assert.deepEqual(book.scenes.Story_0462.changes, source.scenes.Story_0462.changes);
});

test('old downloads and new variables work without mutating choices or replacing media IDs', () => {
  const source = { endings: {}, items: {
    Item_a: { visible: true, kind: 1, name: '열매', description: '{수량}개', details: [{ type: 'text', text: '{이름}의 열매 {수량}개' }] },
    Item_b: { visible: true, kind: 0, name: '쪽지' },
  }, scenes: { Story_0221: { text: '도토리님, 도토리 {수량:Item_a}개', image: '{이름}', toast: '{수량} / {Item_a}',
    choices: [{ id: '{이름}', text: '{name} {수량}' }] } } };
  const render = storyRenderer('theLAB', source, '유나');
  const book = render({ Item_a: 2, Item_b: 1 });
  const scene = book.scenes.Story_0221;
  assert.equal(scene.text, '유나님, 도토리 2개');
  assert.equal(scene.image, '{이름}');
  assert.equal(scene.toast, '3 / 2');
  assert.equal(render({}).scenes.Story_0221.toast, '0 / 0');
  assert.deepEqual(scene.choices[0], { id: '{이름}', text: '유나 3' });
  assert.equal(book.items.Item_a.details[0].text, '유나의 열매 2개');
  assert.equal(render({}).scenes.Story_0221.text, '유나님, 도토리 0개');
});


const lab = JSON.parse(readFileSync(new URL('../src/data/theLAB.json', import.meta.url)));
const markers = JSON.parse(readFileSync(new URL('../stories/theLAB.json', import.meta.url))).cues;

test('the greenhouse choice changes only the address, including on resume and restart', () => {
  const render = storyRenderer('theLAB', lab, '하늘', markers);
  for (const index of [0, 1]) {
    let p = start(lab, [], 'Story_0461');
    const step = i => {
      const book = render(p.run.inventory);
      const id = book.scenes[p.run.node].choices[i].id;
      const next = choose(book, p, id, 0);
      assert.deepEqual(next, choose(lab, p, id, 0));
      p = next;
    };
    assert.match(render(p.run.inventory).scenes.Story_0461.text, /하늘님, 어때요/);
    step(index);
    step(0);
    step(0);
    assert.equal(p.run.node, 'Story_0465');
    const saved = restore(lab, JSON.parse(JSON.stringify(p)));
    const book = render(saved.run.inventory);
    const label = index === 0 ? '하늘님' : '신님';
    assert.ok(book.scenes.Story_0465.text.includes(label + '이 믿어보래요'));
    assert.ok(book.scenes.Story_0500.text.includes(label + ', 이 소리'));
    assert.equal(book.scenes.Story_0018.text, lab.scenes.Story_0018.text);
    assert.equal(book.scenes.Story_0461.choices[1].text, '신님이라고 불러도 괜찮다고 한다');
    assert.equal(book.items.Item_acorn.name, '도토리');
    assert.equal(render(start(lab).run.inventory).scenes.Story_0500.text, lab.scenes.Story_0500.text);
  }
});

test('reading history keeps both visits to the same corridor distinct', () => {
  const render = storyRenderer('theLAB', lab, '유나');
  const history = ['0233', '0461', '0462', '0233'].map(n => ({ node: 'Story_' + n }));
  const past = historyScenes(lab, history, render);
  assert.match(past[0].text, /^"신님,/);
  assert.match(past[1].text, /신님은, 진짜 신님이에요/);
  assert.match(past[3].text, /^"유나님,/);
  assert.equal(historyScenes(lab, history.slice(0, 1), render)[0].text, past[0].text);
});

test('personalizing the 0655 cue preserves both reactions without editing the pack', () => {
  cues.theLAB = markers;
  const render = storyRenderer('theLAB', lab, '하늘', markers);
  for (const count of [0, 1]) {
    const scene = render({ Item_dotori: count }).scenes.Story_0655;
    const parts = splitScene('theLAB', 'Story_0655', scene.text, scene.reactionAnchor);
    assert.ok(parts.after.startsWith(count ? '"하늘님, 고마워요!' : '"신님, 고마워요!'));
    assert.deepEqual(parts.labels, markers['0655'].slice(1));
    assert.equal(parts.before + parts.after, scene.text);
  }
  assert.equal(markers['0655'][0], '"신님, 고마워요!');
});

test('translated sound markers that cut through an address still play at the original action', () => {
  for (const [text, anchor, action] of [
    ['“…God?”\nThe child sits up.\n\n“God?', 'sits up.\n\n“G', 'sits up.'],
    ['「…神さま？」\nその子が身を起こします。\n\n「神さま、', '身を起こします。\n\n「神', '身を起こします。'],
  ]) {
    const scene = { ...lab.scenes.Story_0504, text, sfxAt: anchor };
    const render = storyRenderer('theLAB', { scenes: { Story_0504: scene }, endings: {}, items: {} }, 'Charlotte');
    const changed = render({ Item_dotori: 1 }).scenes.Story_0504;
    assert.match(changed.text, /Charlotte/);
    assert.equal(sceneCue(changed, changed.text, false).at, changed.text.indexOf(action));
  }
});

test('the LAB starts without a prompt, pauses at the acorn, then continues on the same turn', () => {
  const render = storyRenderer('theLAB', lab, '도토리', markers);
  const first = render({});
  assert.deepEqual(Object.keys(first.scenes).filter(k => first.scenes[k].input), ['Story_0461']);
  assert.equal(first.scenes[start(lab).run.node].input, undefined);
  const p = start(lab, [], 'Story_0461');
  const prefix = inputPassage(first.scenes[p.run.node]);
  assert.equal(prefix.initial, '도토리');
  assert.match(prefix.content, /내밉니다\.$/);
  assert.doesNotMatch(prefix.content, /어때요|input:|도토리님/);
  const next = assignVariable({ ...p, cursor: { end: 419, choices: true, offset: 3 } }, prefix.id, '윤슬');
  assert.equal(next.cursor, undefined);
  assert.equal(next.run.turns, p.run.turns);
  assert.equal(next.run.inventory, p.run.inventory);
  const saved = restore(lab, JSON.parse(JSON.stringify(next)));
  const scene = render({}, {}, saved.run.assignment).scenes[p.run.node];
  const suffix = inputPassage(scene, !!saved.run.assignment);
  assert.equal(suffix.waiting, false);
  assert.match(suffix.content, /^"그래서 생각해봤는데요.\n윤슬님, 어때요/);
  for (const [i,c] of scene.choices.entries()) {
    const chosen = choose(lab, saved, c.id);
    const book = render(chosen.run.inventory, storyGlobals(chosen.run.history));
    assert.equal(chosen.run.assignment, undefined);
    assert.ok(book.scenes.Story_0500.text.includes(i ? '신님,' : '윤슬님,'));
    assert.equal(book.items.Item_acorn.name, '도토리');
  }
});

test('author-defined globals support literals, input, replacement, history, rewind and reset', () => {
  const scene = (text, target, important = false) => ({text, changes: [], image: null, toast: '',
    choices: [{id: 'go', text: '{도시}로', kind:'Normal', important, results:[[[target,100]]]}]});
  const source = { start: 'a', items: {}, scenes: {
    a: scene('{set:도시|서울}여기는 {도시}', 'b'),
    b: scene('지금은 {도시}. {input:도시|어디로 갈까요?|부산}다음은 {도시}.', 'c', true),
    c: scene('{도시} 도착. {input:암호|암호는?}기억해. {암호}', 'end'),
  }, endings: { end: { title: '{도시}', text: '{암호} / {도시}', good: true } } };
  const render = storyRenderer('other', source, '');
  const view = p => render(p.run.inventory, storyGlobals(p.run.history), p.run.assignment);
  const first = start(source);
  assert.equal(view(first).scenes.a.text, '여기는 서울');
  const b = choose(source, first, 'go');
  assert.equal(assignVariable(b,'도시','{암호}'),b);
  assert.equal(assignVariable(b,'__proto__','invalid'),b);
  const selected = assignVariable(b,'도시','제주');
  assert.equal(view(selected).scenes.b.text, '지금은 서울. 다음은 제주.');
  assert.equal(view(selected).scenes.b.choices[0].text, '제주로');
  const c = assignVariable(choose(source,selected,'go'),'암호','달빛 42');
  const end = restore(source, JSON.parse(JSON.stringify(choose(source,c,'go'))));
  assert.equal(view(end).endings.end.text, '달빛 42 / 제주');
  assert.deepEqual(historyScenes(source,end.run.history,render).map(s=>s.text),
    ['여기는 서울','지금은 서울. 다음은 제주.','제주 도착. 기억해. 달빛 42']);
  const back = rewindImportant(end);
  assert.equal(back.run.node,'b');
  assert.deepEqual(back.run.assignment,['도시','제주']);
  assert.deepEqual(storyGlobals(back.run.history),{도시:'서울'});
  assert.equal(view(start(source)).scenes.a.text,'여기는 서울');
});
