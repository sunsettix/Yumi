import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { RELEASE_POSTER_VT, shouldAnimateTransition } from '../../src/lib/kinozal/transition.ts';

const all = { supported: true, reducedMotion: false, hidden: false, hasSource: true };

describe('poster flight', () => {
  it('names the shared element', () => {
    assert.equal(RELEASE_POSTER_VT, 'kz-release-poster');
  });

  it('animates when everything allows it', () => {
    assert.equal(shouldAnimateTransition(all), true);
  });

  it('skips without the View Transitions API', () => {
    assert.equal(shouldAnimateTransition({ ...all, supported: false }), false);
  });

  it('skips with reduced motion', () => {
    assert.equal(shouldAnimateTransition({ ...all, reducedMotion: true }), false);
  });

  it('skips while the window is hidden', () => {
    assert.equal(shouldAnimateTransition({ ...all, hidden: true }), false);
  });

  it('skips without a source poster', () => {
    assert.equal(shouldAnimateTransition({ ...all, hasSource: false }), false);
  });
});
