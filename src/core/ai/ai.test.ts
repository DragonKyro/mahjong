import { describe, expect, it } from 'vitest';
import { chooseAction } from './index';
import { createMatch, pendingSeats } from '../engine';
import { defaultRulesFor } from '../variants';
import { handsWon, playOut } from './playout';

// Hong Kong is played by trained networks (see ../nn); its heuristic player is
// tested in ../nn/teacher.test.ts. These are the heuristic variants.
describe('heuristic AIs', () => {
  it.each(['taiwan', 'riichi', 'american'] as const)('plays whole %s matches', (variant) => {
    for (const seed of [31, 32]) {
      const s = playOut(seed, defaultRulesFor(variant), variant);
      expect(s.history.length).toBeGreaterThanOrEqual(4);
    }
  });

  it.each([
    ['taiwan', 0.5],
    ['riichi', 0.5],
    ['american', 0.2],
  ] as const)('wins a fair share of %s hands', (variant, rate) => {
    let hands = 0;
    let wins = 0;
    for (const seed of [41, 42, 43, 44]) {
      const s = playOut(seed, defaultRulesFor(variant), variant);
      hands += s.history.length;
      wins += handsWon(s);
    }
    expect(wins / hands).toBeGreaterThan(rate);
  });

  it('is deterministic', () => {
    const a = playOut(21, defaultRulesFor('taiwan'), 'taiwan');
    const b = playOut(21, defaultRulesFor('taiwan'), 'taiwan');
    expect(a.scores).toEqual(b.scores);
    expect(a.seq).toBe(b.seq);
  });

  it('refuses to play a neural variant without its network', () => {
    const s = createMatch({ variant: 'hk', rules: defaultRulesFor('hk'), seed: 1, seats: [0, 1, 2, 3].map((i) => ({ name: `AI ${i}`, ai: true })) });
    expect(() => chooseAction(s, pendingSeats(s)[0]!)).toThrow(/network isn't loaded/);
  });
});
