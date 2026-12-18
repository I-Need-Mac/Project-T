import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolveTester } from '../src/story/tester.ts';

const id = 'P-1234-5678-9ABC-DEF0-1234';
const evidence = { signedAppTransactionIOS: 'signed', status: 'licensed' };
test('tester activation and removal require a fresh server decision', async () => {
  for (const allowed of [false, true, false]) {
    const result = await resolveTester(evidence, async token => {
      assert.equal(token, 'signed');
      return { id, allowed };
    });
    assert.deepEqual(result, { status: { id, allowed }, token: allowed ? 'signed' : null });
  }
});
test('a local license, missing evidence or malformed server response cannot unlock stories', async () => {
  await assert.rejects(resolveTester({ status: 'licensed' }, async () => assert.fail()));
  await assert.rejects(resolveTester({ ...evidence, status: 'unlicensed' }, async () => assert.fail()));
  await assert.rejects(resolveTester(evidence, async () => ({ id, allowed: 'false' })));
  await assert.rejects(resolveTester(evidence, async () => ({ id: 'invalid', allowed: true })));
  await assert.rejects(resolveTester(evidence, async () => { throw new Error('offline'); }));
});
