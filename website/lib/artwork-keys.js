import { createPublicKey, generateKeyPairSync, randomBytes, verify } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { run } from './database.js';
import { artworkProof, keyIdPattern } from './artwork-proof.js';

const maxAge = 60_000;

export function openArtworkKeys(file) {
  const db = new DatabaseSync(file);
  db.exec(`create table if not exists keys (
    id text primary key, actor text not null, label text not null, public_key text not null,
    issued integer not null, revoked integer
  );
  create unique index if not exists active_key_per_actor on keys(actor) where revoked is null;
  create table if not exists requests (
    key_id text not null, nonce text not null, expires integer not null, primary key(key_id,nonce)
  );`);
  return db;
}

export const withArtworkKeys = operation => run(operation, 'store/artwork-keys.sqlite', openArtworkKeys);
export const publishers = () => (process.env.ARTWORK_PUBLISHERS ?? '').split(',').map(id => id.trim()).filter(id => /^\d+$/.test(id));
export const listArtworkKeys = db => db.prepare('select id,actor,label,issued,revoked from keys order by issued desc').all();

export function issueArtworkKey(db, actor, label, now = Date.now()) {
  const id = randomBytes(16).toString('hex');
  const { publicKey, privateKey } = generateKeyPairSync('ed25519');
  const publicKeyValue = publicKey.export({ type: 'spki', format: 'der' }).toString('base64url');
  db.prepare('update keys set revoked=? where actor=? and revoked is null').run(now, actor);
  db.prepare('insert into keys (id,actor,label,public_key,issued) values (?,?,?,?,?)').run(id, actor, label, publicKeyValue, now);
  return { id, actor, publicKey: publicKeyValue,
    credential: `${id}.${privateKey.export({ type: 'pkcs8', format: 'der' }).toString('base64url')}` };
}

export function revokeArtworkKey(db, id, now = Date.now()) {
  return db.prepare('update keys set revoked=? where id=? and revoked is null').run(now, id).changes > 0;
}

export function verifyArtworkKey(db, identity, headers, body, once, now = Date.now()) {
  const id = headers['x-artwork-key'], timestamp = headers['x-artwork-time'];
  const nonce = headers['x-artwork-nonce'], signature = headers['x-artwork-signature'];
  if (![id,timestamp,nonce,signature].every(value => typeof value === 'string') ||
      !keyIdPattern.test(id) || !/^\d{13}$/.test(timestamp) || Math.abs(now - Number(timestamp)) > maxAge ||
      !keyIdPattern.test(nonce) || !/^[A-Za-z0-9_-]{86}$/.test(signature)) return { allowed: false };
  const row = db.prepare('select public_key from keys where id=? and actor=? and revoked is null').get(id, identity.actor);
  if (!row) return { allowed: false };
  const key = createPublicKey({ key: Buffer.from(row.public_key, 'base64url'), format: 'der', type: 'spki' });
  if (!verify(null, artworkProof(id, timestamp, nonce, headers.authorization, JSON.stringify(body)),
    key, Buffer.from(signature, 'base64url'))) return { allowed: false };
  if (!once) return { allowed: true, id };
  db.prepare('delete from requests where expires<?').run(now);
  const allowed = db.prepare('insert or ignore into requests values (?,?,?)').run(id, nonce, Number(timestamp) + maxAge).changes > 0;
  return { allowed, id, write: allowed };
}
