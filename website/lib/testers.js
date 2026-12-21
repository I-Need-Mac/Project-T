import { createHash } from 'node:crypto';

export function testers(db) {
  return db.prepare('select id, label, created from testers order by created desc').all();
}

export function editTester(db, { op, id, label = '' }, now) {
  if (typeof id !== 'string') return 400;
  id = normalizeAccount(id);
  if (!id) return 400;
  if (op === 'testerRemove') {
    return db.prepare('delete from testers where id=?').run(id).changes ? 200 : 409;
  }
  if (op !== 'testerAdd' || typeof label !== 'string' || label.length > 50) return 400;
  return db.prepare('insert or ignore into testers values(?,?,?)').run(id,label.trim(),now).changes ? 200 : 409;
}

// Retain support for iOS 1.0.1 while users update.
export function normalizeAccount(value) {
  const raw = value.trim().toUpperCase();
  if (/^[PS](-[A-F0-9]{4}){5}$/.test(raw)) return raw;
  const digits = raw.replace(/[ -]/g, '');
  return /^\d{20}$/.test(digits) ? digits.match(/.{4}/g).join('-') : null;
}

// Only an installation digest reaches the registry. The displayed account
// number alone cannot authorize downloads.
export function testerId(key) {
  if (typeof key !== 'string' || !/^[PSD][a-f0-9]{64}$/.test(key)) return null;
  const digest = createHash('sha256').update(key).digest('hex');
  if (key[0] === 'D') return Array.from({length:5}, (_,i) =>
    String(parseInt(digest.slice(i*8,i*8+8),16) % 10000).padStart(4,'0')).join('-');
  const hash = digest.slice(0,20).toUpperCase();
  return key[0] + '-' + hash.match(/.{4}/g).join('-');
}
