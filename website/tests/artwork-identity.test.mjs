import test from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, sign } from 'node:crypto';
import { audience, identifyArtworkPublisher, isArtworkDiff } from '../lib/artwork-identity.js';
import handler from '../api/artwork-release.js';

const now = 1700000000;
const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const keys = async () => [{ ...publicKey.export({ format: 'jwk' }), kid: 'test-key', use: 'sig' }];
const claims = {
  iss: 'https://token.actions.githubusercontent.com', aud: audience, iat: now - 1, nbf: now - 2, exp: now + 299,
  repository_id: '567709112', repository_owner_id: '105097190', ref: 'refs/heads/main', event_name: 'push',
  workflow_ref: 'I-Need-Mac/Project-T/.github/workflows/artwork-release.yml@refs/heads/main',
  actor_id: '123', run_id: '456', sha: 'a'.repeat(40),
};
function token(changes = {}, header = {}) {
  const encode = value => Buffer.from(JSON.stringify(value)).toString('base64url');
  const data = `${encode({ alg: 'RS256', kid: 'test-key', ...header })}.${encode({ ...claims, ...changes })}`;
  return `Bearer ${data}.${sign('RSA-SHA256', Buffer.from(data), privateKey).toString('base64url')}`;
}

test('accepts the intended signed workflow and authorized GitHub actor', async () => {
  assert.deepEqual(await identifyArtworkPublisher(token(), ['123'], keys, now), {
    actor: '123', run: '456', sha: 'a'.repeat(40),
  });
});

test('rejects wrong actor, workflow, audience, repository, event, expiry and signatures', async () => {
  for (const change of [{ actor_id: '999' }, { ref: 'refs/heads/other' }, { workflow_ref: 'elsewhere' },
    { aud: 'another service' }, { repository_id: '1' }, { repository_owner_id: '1' },
    { event_name: 'pull_request' }, { exp: now }, { nbf: now + 90 }]) {
    assert.equal(await identifyArtworkPublisher(token(change), ['123'], keys, now), undefined);
  }
  assert.equal(await identifyArtworkPublisher(token({}, { alg: 'none' }), ['123'], keys, now), undefined);
  const tampered = token().split('.');
  tampered[2] = (tampered[2][0] === 'A' ? 'B' : 'A') + tampered[2].slice(1);
  assert.equal(await identifyArtworkPublisher(tampered.join('.'), ['123'], keys, now), undefined);
});

test('unsigned requests cannot reach the release operations', async () => {
  const response = { setHeader() {}, status(code) { this.code = code; return this; }, json(value) { return value; } };
  await handler({ method: 'POST', headers: {}, body: { action: 'web-deploy' } }, response);
  assert.equal(response.code, 403);
});

test('automatic releases allow same-path image edits and reject changed code and renames', () => {
  const image = { filename: 'artwork/RYTA/cover.png', status: 'modified' };
  assert.equal(isArtworkDiff({ status: 'ahead', files: [image] }), true);
  assert.equal(isArtworkDiff({ status: 'ahead', files: [image, { filename: 'artwork/sync.py', status: 'modified' }] }), false);
  assert.equal(isArtworkDiff({ status: 'ahead', files: [{ ...image, status: 'renamed' }] }), false);
  assert.equal(isArtworkDiff({ status: 'diverged', files: [image] }), false);
  assert.equal(isArtworkDiff({ status: 'ahead', files: Array(300).fill(image) }), false);
});
