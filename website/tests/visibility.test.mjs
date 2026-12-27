import test from 'node:test';
import assert from 'node:assert/strict';
import { open, readStore, setVisibility } from '../lib/database.js';

test('visibility filters before ranking, supports empty shelves and rejects stale updates', () => {
  const db=open(':memory:');
  try {
    const admin=()=>readStore(db,1,true);
    const ids=admin().stories.map(s=>s.id);
    const visible=tester=>readStore(db,1,false,tester).stories.map(s=>s.id);
    const save=(story,mode,revision=admin().revision)=>setVisibility(db,{story,mode,revision});
    assert.deepEqual(visible(false),ids);
    const old=admin().revision;
    assert.equal(save(ids[0],'test'),200);
    assert.equal(save(ids[0],'public',old),409);
    assert.equal(save(ids[0],'wrong'),400);
    assert.equal(save('unknown','hidden'),400);
    assert.deepEqual(visible(false),ids.slice(1));
    assert.deepEqual(visible(true),ids);
    assert.deepEqual(readStore(db,1,false,true).testOnly,[ids[0]]);
    for(const id of ids) assert.equal(save(id,'hidden'),200);
    assert.deepEqual(visible(true),[]);
    assert.deepEqual(visible(false),[]);
    assert.equal(admin().stories.length,ids.length);
    assert.equal(save(ids[0],'public'),200);
    assert.deepEqual(visible(false),[ids[0]]);
  } finally { db.close(); }
});
