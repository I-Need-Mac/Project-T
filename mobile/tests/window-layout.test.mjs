import test from 'node:test';
import assert from 'node:assert/strict';
import { windowLayout } from '../src/story/window-layout.ts';

for (const [device, w, h, columns] of [
  ['narrow cover', 320, 832, false], ['Fold cover', 360, 840, false],
  ['Fold open', 738, 819, true], ['Duo outer', 466, 678, false], ['Duo inner', 890, 626, true],
  ['landscape', 844, 390, true], ['split view', 350, 600, false],
  ['tablet portrait', 820, 1180, true], ['tablet landscape', 1180, 820, true],
]) test(device + ' adapts to available window size', () => {
  for (const tablet of [true, false]) {
    const layout = windowLayout(w, h, tablet);
    assert.equal(layout.columns, columns);
    assert.ok(layout.imageHeight <= h * .75);
    assert.ok(layout.choiceHeight + layout.headerHeight + 76 < h);
    assert.ok((Math.min(layout.shelfWidth, w) - layout.gutter * 2) / (columns ? 2 : 1) >= 280);
  }
});
