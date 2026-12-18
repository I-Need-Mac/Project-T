import { createHash } from 'node:crypto';

export function testers(db) {
  return db.prepare('select id, label, created from testers order by created desc').all();
}

export function editTester(db, { op, id, label = '' }, now) {
  if (typeof id !== 'string' || !/^[PS](-[A-F0-9]{4}){5}$/.test(id)) return 400;
  if (op === 'testerRemove') {
    return db.prepare('delete from testers where id=?').run(id).changes ? 200 : 409;
  }
  if (op !== 'testerAdd' || typeof label !== 'string' || label.length > 50) return 400;
  return db.prepare('insert or ignore into testers values(?,?,?)').run(id,label.trim(),now).changes ? 200 : 409;
}

// The Edge Function supplies a digest of verified Apple data. The displayed ID
// alone can neither query membership nor authorize a story download.
export function testerId(key) {
  if (typeof key !== 'string' || !/^[PS][a-f0-9]{64}$/.test(key)) return null;
  const hash = createHash('sha256').update(key).digest('hex').slice(0,20).toUpperCase();
  return key[0] + '-' + hash.match(/.{4}/g).join('-');
}
