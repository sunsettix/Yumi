import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ACCENTS, DEFAULT_ACCENT, accentVars, hexToRgbTriplet } from '../../src/lib/kinozal/accent.ts';

describe('accents', () => {
  it('offers six accents in the spec order', () => {
    assert.deepEqual(ACCENTS.map((a) => a.id), ['amber', 'sakura', 'azure', 'mint', 'lilac', 'scarlet']);
  });

  it('defaults to amber', () => {
    assert.equal(DEFAULT_ACCENT, 'amber');
  });

  it('gives the accent as hex and as an rgb triplet for rgb(... / alpha)', () => {
    assert.deepEqual(accentVars('amber'), { '--kz-accent': '#f2b84b', '--kz-accent-rgb': '242 184 75' });
  });

  it('falls back to amber for an unknown id', () => {
    assert.deepEqual(accentVars('nope'), accentVars('amber'));
  });

  it('converts hex to an rgb triplet', () => {
    assert.equal(hexToRgbTriplet('#6cb6ff'), '108 182 255');
  });
});
