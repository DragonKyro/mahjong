import { describe, expect, it } from 'vitest';
import { handsWon, playOut } from '../ai/playout';
import { DEFAULT_HK_RULES, type HkRules } from '../variants/hk';
import { teacherAction } from './teacher';

const play = (seed: number, rules: HkRules = DEFAULT_HK_RULES) => playOut(seed, rules, 'hk', teacherAction);

// The heuristic HK player: the imitation teacher, the "vs heuristic" benchmark and the test driver.
describe('HK heuristic (teacher)', () => {
  it('plays whole matches legally', () => {
    expect(play(11).history.length).toBeGreaterThanOrEqual(4);
  });

  it('wins a fair share of hands (the 3-faan minimum is reachable)', () => {
    let hands = 0;
    let wins = 0;
    for (const seed of [1, 2, 3]) {
      const s = play(seed);
      hands += s.history.length;
      wins += handsWon(s);
    }
    expect(wins / hands).toBeGreaterThan(0.4);
  });

  it('copes with house rules (seven pairs, multi-win, full gun, chicken hands)', () => {
    const rules: HkRules = { ...DEFAULT_HK_RULES, sevenPairs: true, multiWin: true, payment: 'fullGun', minFaan: 0, rounds: 1 };
    expect(play(5, rules).over).toBe(true);
  });

  it('is deterministic', () => {
    const a = play(21);
    const b = play(21);
    expect(a.scores).toEqual(b.scores);
    expect(a.seq).toBe(b.seq);
  });
});
