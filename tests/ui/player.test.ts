import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  PLAYER_IDLE_MS,
  groupDubbers,
  panelEpisodes,
  panelTabs,
  playerSubtitle,
} from '../../src/lib/kinozal/player.ts';

describe('player chrome', () => {
  it('hides controls after 2.5 s of idle', () => {
    assert.equal(PLAYER_IDLE_MS, 2500);
  });

  it('offers all three tabs online and no source tab for local files', () => {
    assert.deepEqual(panelTabs(false), ['series', 'dubbing', 'source']);
    assert.deepEqual(panelTabs(true), ['series', 'dubbing']);
  });
});

describe('panelEpisodes', () => {
  const episodes = [
    { position: 3, name: '3 серия' },
    { position: 1, name: '1 серия' },
    { position: 2, name: '2 серия' },
  ];

  it('keeps the online list as it is', () => {
    assert.deepEqual(panelEpisodes(episodes, [1], false).map((e) => e.position), [3, 1, 2]);
  });

  it('keeps only downloaded episodes in local mode, sorted', () => {
    assert.deepEqual(panelEpisodes(episodes, [3, 1], true).map((e) => e.position), [1, 3]);
  });

  it('falls back to downloaded positions when the API list has none of them', () => {
    assert.deepEqual(panelEpisodes([], [2, 0], true), [
      { position: 0, name: 'Локальный файл' },
      { position: 2, name: 'Серия 2' },
    ]);
  });
});

describe('groupDubbers', () => {
  it('sorts subtitles by type, flag and name, pinned first', () => {
    const list = [
      { name: 'AniLibria' },
      { name: 'Crunchyroll', type: 1 },
      { name: 'SubTeam', is_sub: true },
      { name: 'Русские Субтитры' },
      { name: 'AniDUB', pinned: true },
    ];
    const g = groupDubbers(list);
    assert.deepEqual(g.voice.map((d) => d.name), ['AniDUB', 'AniLibria']);
    assert.deepEqual(g.sub.map((d) => d.name), ['Crunchyroll', 'SubTeam', 'Русские Субтитры']);
  });
});

describe('playerSubtitle', () => {
  it('joins episode, dub and source', () => {
    assert.equal(
      playerSubtitle({ episodeLabel: '7 серия', dubberName: 'AniLibria', sourceLabel: 'Kodik', filler: false }),
      '7 серия · AniLibria · Kodik',
    );
  });

  it('skips an empty source and a source equal to the dub', () => {
    assert.equal(
      playerSubtitle({ episodeLabel: '7 серия', dubberName: 'AniLibria', sourceLabel: '', filler: false }),
      '7 серия · AniLibria',
    );
    assert.equal(
      playerSubtitle({ episodeLabel: '7 серия', dubberName: 'Libria', sourceLabel: 'Libria', filler: true }),
      '7 серия · Libria · Филлер',
    );
  });
});
