import test from 'node:test';
import assert from 'node:assert/strict';
import handler from '../api/studio-config.js';

test('only a Supabase publishable key may reach the studio browser', () => {
  const res = { setHeader() {}, status(code) { this.code = code; return this; }, end() { return this.code; }, json(value) { return value; } };
  const key = 'sb_publishable_' + 'x'.repeat(25);
  const original = process.env.STUDIO_PUBLISHABLE_KEY;
  try {
    for (const invalid of ['', 'sb_secret_' + 'x'.repeat(25), 'x'.repeat(43)]) {
      process.env.STUDIO_PUBLISHABLE_KEY = invalid;
      assert.equal(handler({method:'GET'},res),503);
    }
    process.env.STUDIO_PUBLISHABLE_KEY = key;
    assert.equal(handler({method:'POST'},res),405);
    assert.deepEqual(handler({method:'GET'},res),{publishableKey:key});
  } finally {
    if (original === undefined) delete process.env.STUDIO_PUBLISHABLE_KEY;
    else process.env.STUDIO_PUBLISHABLE_KEY = original;
  }
});
