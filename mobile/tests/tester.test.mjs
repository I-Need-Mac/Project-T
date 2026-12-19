import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
import { installation, resolveTester } from '../src/story/tester.ts';
import { accountNumber, installationKey } from '../../supabase/functions/story-download/tester.ts';
import { testerId, editTester, testers } from '../../website/lib/testers.js';
import { DatabaseSync } from 'node:sqlite';

function storage() {
  let marker = null, secret = null;
  return {
    readMarker: async () => marker,
    readSecret: async () => secret,
    writeMarker: async value => { marker = value; },
    writeSecret: async value => { secret = value; },
    random: () => randomBytes(32).toString('hex'),
    hash: async value => createHash('sha256').update(value).digest('hex'),
  };
}

test('offline number survives updates but not deletion, iOS Keychain leftovers, or device restore', async () => {
  const local = storage(), first = await installation(local);
  assert.match(first.id, /^\d{4}(-\d{4}){4}$/);
  assert.deepEqual(await installation(local), first);
  await local.writeMarker(null);
  const fresh = await installation(local);
  assert.notEqual(fresh.id,first.id);
  await local.writeSecret(null);
  assert.notEqual((await installation(local)).id,fresh.id);
  assert.notEqual((await installation(storage())).id,first.id);
});

test('only the registered installation receives all-access and removal takes effect on recheck', async () => {
  const db = new DatabaseSync(':memory:');
  db.exec('create table testers(id text primary key,label text,created integer)');
  const a = await installation(storage()), b = await installation(storage());
  const lookup = async key => ({id:testerId(key), allowed:testers(db).some(row=>row.id===testerId(key))});
  assert.equal(installationKey(a.secret), a.key);
  assert.equal(accountNumber(a.key),a.id);
  assert.equal(testerId(a.key),a.id);
  for (const invalid of [a.id,a.id.replaceAll('-',''),a.key,null,{},'']) assert.equal(installationKey(invalid),null);
  assert.equal(await resolveTester(a,lookup),false);
  assert.equal(editTester(db,{op:'testerAdd',id:a.id.replaceAll('-','')},1),200);
  assert.equal(await resolveTester(a,lookup),true);
  assert.equal(await resolveTester(b,lookup),false);
  await assert.rejects(resolveTester(b,async()=>({id:a.id,allowed:true})));
  await assert.rejects(resolveTester(a,async()=>({id:a.id,allowed:'true'})));
  assert.equal(editTester(db,{op:'testerRemove',id:a.id},2),200);
  assert.equal(await resolveTester(a,lookup),false);
  db.close();
});
