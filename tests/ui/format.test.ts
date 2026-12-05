import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ageLabel, episodeLeftLabel, progressFraction, ratingLabel } from '../../src/lib/kinozal/format.ts';

describe('ratingLabel', () => {
  it('shows two decimals', () => assert.equal(ratingLabel(4.893), '4.89'));
  it('hides a missing or zero rating', () => {
    assert.equal(ratingLabel(0), null);
    assert.equal(ratingLabel(null), null);
    assert.equal(ratingLabel(undefined), null);
  });
});

describe('ageLabel', () => {
  it('maps Anixart age ratings like the release page', () => {
    assert.equal(ageLabel(1), '0+');
    assert.equal(ageLabel(2), '6+');
    assert.equal(ageLabel(3), '12+');
    assert.equal(ageLabel(4), '16+');
    assert.equal(ageLabel(5), '18+');
    assert.equal(ageLabel('4'), '16+');
  });
  it('hides a missing rating', () => {
    assert.equal(ageLabel(null), null);
    assert.equal(ageLabel(undefined), null);
  });
});

describe('progressFraction', () => {
  it('is position over duration, clamped to 0..1', () => {
    assert.equal(progressFraction(300, 1200), 0.25);
    assert.equal(progressFraction(1500, 1200), 1);
    assert.equal(progressFraction(-5, 1200), 0);
  });
  it('is 0 without a duration', () => assert.equal(progressFraction(10, 0), 0));
});

describe('episodeLeftLabel', () => {
  it('says how many minutes are left', () => {
    assert.equal(episodeLeftLabel(7, 300, 1200), 'Серия 7 · осталось 15 мин');
  });
  it('says less than a minute near the end', () => {
    assert.equal(episodeLeftLabel(7, 1170, 1200), 'Серия 7 · меньше минуты');
  });
});
