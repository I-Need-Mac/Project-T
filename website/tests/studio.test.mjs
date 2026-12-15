import test from 'node:test'
import assert from 'node:assert/strict'
import { create, validate, snapshot, book } from '../public/studio-assets/model.js'

test('example has two endings and a gated choice', () => {
  const p = create('letter', true)
  assert.deepEqual(validate(p), [])
  const b = book(p)
  assert.equal(Object.keys(b.endings).length, 2)
  assert.deepEqual(b.scenes['S-0002'].choices[0].gate, ['I-0001','More','0'])
})

test('reject missing targets, invalid weights and unknown media', () => {
  const p = create('letter', true)
  Object.assign(p.nodes[0].choices[0], {to:'S-0077', alt:'E-0002', percent:200})
  p.nodes[0].image='missing.jpg'
  assert.equal(validate(p).length, 3)
})

test('public payload excludes notes, presets and unused files', () => {
  const p = create('letter', true)
  p.nodes[0].memo='secret'
  p.presets=[{name:'secret'}]
  p.files={'unused.png':'secret','cover.png':'public'}
  p.nodes[0].image='cover.png'
  const release = snapshot(p)
  assert.ok(!JSON.stringify(release).includes('secret'))
  assert.equal(release.files['cover.png'],'public')
})

test('mapped probability groups have exactly 100 total weight', () => {
  const p = create('letter', true)
  Object.assign(p.nodes[0].choices[0], {alt:'E-0001',percent:30})
  assert.deepEqual(book(p).scenes['S-0001'].choices[0].results[0], [['S-0002',70],['E-0001',30]])
})
