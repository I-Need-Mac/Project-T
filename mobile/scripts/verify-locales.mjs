import { visibleTranslation } from './localize.mjs';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { start, choose } from '../src/story/engine.ts';
import { localized, visitCopy } from '../src/story/locale.ts';
import { matchCard, validateCard, validatePack } from '../src/story/pack.ts';

const root = 'dist/multilingual';
const read = path => JSON.parse(readFileSync(path, 'utf8'));
const cards = read(root + '/public/catalog.json');
for (const card of cards) {
  const {id,version} = card;
  const routes = read('../localization/' + id + '/routes.json');
  for (const demo of [true,false]) {
    const dir = root + (demo ? '/public/' : '/private/') + id + '/' + version + '/';
    const p = read(dir + (demo ? 'preview' : 'pack') + '.json');
    for (const a of Object.values(p.assets)) {
      const data = readFileSync(dir + a.file);
      assert.equal(data.length, a.size);
      assert.equal(createHash('md5').update(data).digest('hex'), a.md5);
    }
    const keys = new Set();
    visitCopy(p,(key,v)=>{ keys.add(key); return v; });
    for (const l of ['ko','ja','en']) {
      if (l !== 'ko') {
        for (const k of Object.keys(card.translations[l])) assert.match(k,/^(title|store)\./);
        for (const k of Object.keys(p.book.translations[l])) assert(keys.has(k), k);
      }
      const edition = localized(p,l);
      matchCard(validateCard(localized(card,l)), validatePack(edition,demo));
      const b = edition.book;
      if (l !== 'ko') visitCopy(edition,(key,v)=>{
        assert(!/[가-힣ㄱ-ㅎㅏ-ㅣ]|【(CUE|IMG|SFX)】/u.test(visibleTranslation(v)),key);
        return v;
      });
      if (demo) { assert.deepEqual(b.endings,{}); continue; }
      assert.deepEqual(Object.keys(b.endings).sort(),Object.keys(routes).sort());
      let steps = 0;
      for (const [ending,path] of Object.entries(routes)) {
        const choices = path.split(" ").map(s=>s.split("."));
        let progress = start(b);
        for (const [i,[node,index]] of choices.entries()) {
          assert.equal(progress.run.node,'Story_'+node);
          const choice = b.scenes[progress.run.node].choices[index].id;
          const next = choices[i+1];
          const target = next ? 'Story_'+next[0] : ending;
          let result;
          for (let r=0;r<100;r++) {
            result=choose(b,progress,choice,(r+.5)/100);
            if(result.run.node===target) break;
          }
          assert.equal(result.run.node,target,choice);
          progress=result;
          steps++;
        }
        assert(progress.endings.includes(ending));
      }
      console.log(id,l,Object.keys(b.scenes).length,'scenes',Object.keys(routes).length,'endings',steps,'steps');
    }
  }
}
