import { createHash, createPrivateKey, randomBytes, sign } from 'node:crypto';
import assert from 'node:assert/strict';
import test from 'node:test';
import handler from '../api/artwork-keys.js';
import { artworkProof } from '../lib/artwork-proof.js';
import { issueArtworkKey, listArtworkKeys, openArtworkKeys, revokeArtworkKey, verifyArtworkKey } from '../lib/artwork-keys.js';

const now = 1_750_000_000_000;
const body = { action: 'publish-story', id: 'RYTA' };

function headers(credential, data = body, time = now) {
  const [id, encoded] = credential.split('.');
  const key = createPrivateKey({ key: Buffer.from(encoded, 'base64url'), format: 'der', type: 'pkcs8' });
  const timestamp = String(time), nonce = randomBytes(16).toString('hex'), authorization = 'Bearer mock-github-proof';
  const signature = sign(null, artworkProof(id, timestamp, nonce, authorization, JSON.stringify(data)), key).toString('base64url');
  return { authorization, 'x-artwork-key': id, 'x-artwork-time': timestamp,
    'x-artwork-nonce': nonce, 'x-artwork-signature': signature };
}

test('an issued private key proves the request body and actor, and cannot replay a mutation', t => {
  const db = openArtworkKeys(':memory:');
  t.after(() => db.close());
  const { credential } = issueArtworkKey(db, '123', 'Artist', now);
  const signed = headers(credential);
  assert.equal(verifyArtworkKey(db, { actor: '124' }, signed, body, true, now).allowed, false);
  assert.equal(verifyArtworkKey(db, { actor: '123' }, signed, { ...body, id: 'theLAB' }, true, now).allowed, false);
  assert.equal(verifyArtworkKey(db, { actor: '123' }, signed, body, true, now + 60_001).allowed, false);
  assert.equal(verifyArtworkKey(db, { actor: '123' }, signed, body, true, now).allowed, true);
  assert.equal(verifyArtworkKey(db, { actor: '123' }, signed, body, true, now).allowed, false);
  assert.equal(JSON.stringify(listArtworkKeys(db)).includes(credential), false);
});

test('rotation and revocation block subsequent signed uploads immediately', t => {
  const db = openArtworkKeys(':memory:');
  t.after(() => db.close());
  const identity = { actor: '123' };
  const file = { action: 'media-file', path: 'story-media/RYTA/1/picture.jpg' };
  const first = issueArtworkKey(db, '123', 'First', now);
  const second = issueArtworkKey(db, '123', 'Next', now + 1);
  assert.equal(verifyArtworkKey(db, identity, headers(first.credential, file), file, false, now).allowed, false);
  assert.equal(verifyArtworkKey(db, identity, headers(second.credential, file), file, false, now).allowed, true);
  assert.equal(revokeArtworkKey(db, second.id, now + 2), true);
  assert.equal(verifyArtworkKey(db, identity, headers(second.credential, file), file, false, now + 2).allowed, false);
});

test('a story editor cannot issue or revoke an artwork key', async t => {
  const editorToken = 'a'.repeat(43);
  const previous = process.env.STORY_EDITOR_HASH;
  process.env.STORY_EDITOR_HASH = createHash('sha256').update(editorToken).digest('hex');
  t.after(() => {
    if (previous === undefined) delete process.env.STORY_EDITOR_HASH;
    else process.env.STORY_EDITOR_HASH = previous;
  });
  for (const action of ['issue', 'revoke']) {
    const res = { setHeader() {}, status(code) { this.code = code; return this; }, json(value) { return value; } };
    await handler({ method: 'POST', headers: { authorization: `Bearer ${editorToken}` }, body: { action } }, res);
    assert.equal(res.code, 403);
  }
});
