const get = id => document.getElementById(id);
const status = get('reader-status');
const scenePanel = get('scene');
const passage = get('passage');
const choices = get('choices');
const inventory = get('inventory');
const sound = get('sound');
const end = get('preview-end');
const music = new Audio();
const effect = new Audio();
music.loop = true;
music.volume = 0.38;
effect.volume = 0.65;
let engine, pack, root, progress, track, meter, peak = -1;

async function read(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error('Preview unavailable');
  return response.json();
}

function updateSound(scene, playEffect) {
  if (scene.bgm) track = scene.bgm;
  if (sound.getAttribute('aria-pressed') !== 'true') {
    music.pause();
    effect.pause();
    return;
  }
  const musicFile = pack.assets[track];
  if (musicFile) {
    if (music.getAttribute('src') !== root + musicFile) music.src = root + musicFile;
    music.play().catch(() => {});
  } else {
    music.pause();
  }
  if (playEffect) {
    effect.pause();
    if (scene.sfx) {
      effect.src = root + pack.assets[scene.sfx];
      effect.play().catch(() => {});
    }
  }
}

function showScene(focus = false) {
  const { book, assets, stops } = pack;
  const { run } = progress;
  const scene = book.scenes[run.node];
  const finished = stops.includes(run.node);
  const figure = document.createElement('figure');
  const addText = text => {
    if (!text.trim()) return;
    const p = document.createElement('p');
    p.textContent = text.trim();
    passage.append(p);
  };
  if (scene.image) {
    const img = document.createElement('img');
    img.src = root + assets[scene.image];
    img.alt = '';
    figure.append(img);
    if (scene.imageCaption) {
      const caption = document.createElement('figcaption');
      caption.textContent = scene.imageCaption;
      figure.append(caption);
    }
  }
  passage.replaceChildren();
  const anchor = scene.imageAfter ? scene.text.indexOf(scene.imageAfter) : -1;
  if (scene.image && scene.imageOrder === 'text-image-text' && anchor >= 0) {
    const split = anchor + scene.imageAfter.length;
    addText(scene.text.slice(0, split));
    passage.append(figure);
    addText(scene.text.slice(split));
  } else {
    if (scene.image && scene.imageOrder !== 'text-image') passage.append(figure);
    addText(scene.text);
    if (scene.image && scene.imageOrder === 'text-image') passage.append(figure);
  }

  const items = engine.visibleInventory(book, run.inventory);
  inventory.hidden = !items.length;
  inventory.textContent = '소지품 · ' + items.map(item => item.name + (item.count > 1 ? ' ×' + item.count : '')).join(', ');
  choices.replaceChildren();
  choices.hidden = finished;
  for (const { choice, enabled } of engine.options(book, run)) {
    const button = document.createElement('button');
    button.type = 'button';
    button.disabled = !enabled;
    button.textContent = choice.text;
    button.addEventListener('click', () => {
      progress = engine.choose(book, progress, choice.id);
      showScene(true);
    });
    choices.append(button);
  }
  end.hidden = !finished;
  const story = new URLSearchParams(location.search).get('story');
  const percent = meter(run) ?? 0;
  if (percent > peak) {
    peak = percent;
    window.storeEvent?.('preview', story, percent);
  }
  if (finished) window.storeEvent?.('sampleEnd', story);
  updateSound(scene, focus);
  if (focus) {
    scenePanel.focus({ preventScroll: true });
    scenePanel.scrollIntoView({ behavior: 'instant' });
  }
}

function restart(focus) {
  track = undefined;
  progress = engine.start(pack.book);
  showScene(focus);
}

async function load() {
  const id = new URLSearchParams(location.search).get('story');
  const catalog = await read('/previews/index.json');
  if (!Object.hasOwn(catalog, id)) {
    status.textContent = '작품 목록에서 미리 볼 작품을 골라 주세요.';
    return;
  }
  const { title, version } = catalog[id];
  root = '/previews/' + id + '/' + version + '/';
  [engine, pack] = await Promise.all([import('/previews/engine.js?meter=1'), read(root + 'preview.json')]);
  get('reader-title').textContent = title;
  document.title = title + ' 무료 미리보기 — 문장사이';
  meter = engine.readingMeter(pack.book, pack.stops);
  restart(false);
  scenePanel.hidden = false;
  status.hidden = true;
  get('reader-controls').hidden = false;
}

sound.addEventListener('click', () => {
  const on = sound.getAttribute('aria-pressed') !== 'true';
  sound.setAttribute('aria-pressed', String(on));
  sound.textContent = on ? '소리 끄기' : '소리 켜기';
  updateSound(pack.book.scenes[progress.run.node], on);
});
get('restart').addEventListener('click', () => restart(true));
load().catch(() => { status.textContent = '미리보기를 불러오지 못했습니다. 페이지를 새로고침해 주세요.'; });
