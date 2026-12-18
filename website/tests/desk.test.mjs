import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import handler from '../api/desk.js';

test('old static admin page is absent and invalid routes return no content', () => {
  assert.equal(existsSync(new URL('../public/admin.html', import.meta.url)), false);
  for (const desk of [undefined, 'admin', '0'.repeat(64), ['0'.repeat(64)]]) {
    const res = {setHeader(){},status(code){this.code=code;return this},end(body){this.body=body}};
    handler({method:'GET', query:{desk}},res);
    assert.equal(res.code,404);
    assert.equal(res.body,undefined);
  }
});
