import test from 'node:test';
import assert from 'node:assert/strict';
import { appearance, defaults, loadPreferences, papers } from '../src/story/preferences.ts';

test('migrate old speed without overriding newly saved settings', () => {
  assert.equal(loadPreferences(null, 'fast').speed, 'fast');
  const saved = { ...defaults, speed: 'slow', ink: 2, paper: 4, bold: true, size: 25, spacing: 2,
    music: true, effects: false, musicLevel: 0, effectsLevel: 100, motion: false, follow: false, illustrations: false };
  assert.deepEqual(loadPreferences(JSON.stringify(saved), 'fast'), saved);
  assert.deepEqual(loadPreferences(JSON.stringify(defaults), 'instant'), defaults);
});

test('corrupt values fall back independently', () => {
  assert.deepEqual(loadPreferences('{', null), defaults);
  assert.deepEqual(loadPreferences(JSON.stringify({ paper: 10, size: -1, spacing: 1.1, speed: 'bad', ink: null,
    musicLevel: 101, effects: 'false', bold: true }), null), { ...defaults, bold: true });
});

test('all paper and ink combinations are legible for prose and choices', () => {
  function luminance(hex) {
    return hex.slice(1).match(/../g).reduce((sum, part, i) => {
      const c = parseInt(part, 16) / 255;
      return sum + [0.2126, 0.7152, 0.0722][i] * (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
    }, 0);
  }
  papers.forEach((theme, paper) => theme.inks.forEach((color, ink) => {
    const t = appearance({ ...defaults, paper, ink, size: 28, spacing: 2 });
    assert.equal(t.prose.lineHeight, 56);
    assert.equal(t.choice.color, color);
    for (const surface of [t.page, t.card, t.panel]) {
      const [a, b] = [luminance(surface), luminance(t.prose.color)].sort((a,b) => a-b);
      assert.ok((b + .05) / (a + .05) >= 4.5, theme.name + color);
    }
  }));
});

test('language changes tune line height without changing the selected size or spacing', () => {
  for (const [language, normal] of Object.entries({ ko: 31, ja: 29, en: 28 })) {
    const prefs = { ...defaults, language, size: 18, spacing: 1 };
    assert.equal(appearance(prefs).prose.lineHeight, normal);
    for (let size = 14; size <= 28; size++) {
      const heights = [0, 1, 2].map(spacing => {
        const { prose } = appearance({ ...prefs, size, spacing });
        assert.equal(prose.fontSize, size);
        return prose.lineHeight;
      });
      assert.ok(size < heights[0] && heights[0] < heights[1] && heights[1] < heights[2]);
    }
  }
});
