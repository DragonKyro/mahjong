// The network that ships in public/policies/hk: it loads, it is the update we
// picked, and it plays legal moves through the game's own chooser. (Their strength is measured with training/hk/evaluate.py; a full
// match takes too long for a unit test.)

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { chooseAction } from '../ai';
import { clearNeural, neuralPlayer, registerNeural } from '../ai/neural';
import { suggestDiscard } from '../ai';
import { applyAction, createMatch, pendingSeats, tryApply, turnOptions, type MatchState } from '../engine';
import { kindOf } from '../tiles';
import { DEFAULT_HK_RULES } from '../variants/hk';
import { ACTION_SPACE_VERSION } from './hkActions';
import { ENCODER_VERSION } from './hkEncode';
import { readHkNet } from './hkNet';
import { loadHkPlayer } from './hkPlayer';
import { teacherAction } from './teacher';

/** The training update shipped (run hk1). */
const UPDATE = 5000;
const bytes = () => readFileSync(join(__dirname, '../../../public/policies/hk/hard.hknet'));

afterEach(clearNeural);

/** Positions from a heuristic-played match, every `every`th action (claims, kongs and discards alike). */
function positions(every: number, cap: number): MatchState[] {
  const out: MatchState[] = [];
  let s = createMatch({ variant: 'hk', rules: DEFAULT_HK_RULES, seed: 77, seats: [0, 1, 2, 3].map((i) => ({ name: `T${i}`, ai: true })) });
  for (let n = 0; out.length < cap && !s.over; n++) {
    if (n % every === 0) out.push(s);
    s = applyAction(s, teacherAction(s, pendingSeats(s)[0]!)!);
  }
  return out;
}

describe('shipped HK network', () => {
  it(`is training update ${UPDATE}, built for this encoder and action space`, () => {
    const { header } = readHkNet(bytes());
    expect(header.meta?.update).toBe(UPDATE);
    expect(header.encoderVersion).toBe(ENCODER_VERSION);
    expect(header.actionSpaceVersion).toBe(ACTION_SPACE_VERSION);
    expect(bytes().length).toBeLessThan(2_000_000);
  });

  it('plays only legal moves through chooseAction, and suggests a discard', () => {
    registerNeural('hk', loadHkPlayer(bytes()));
    expect(neuralPlayer('hk')?.meta.update).toBe(UPDATE);
    let hints = 0;
    for (const base of positions(9, 28)) {
      for (const seat of pendingSeats(base)) {
        const action = chooseAction(base, seat);
        expect(action, `seat ${seat}`).not.toBeNull();
        expect(tryApply(base, action!), JSON.stringify(action)).not.toBeNull();
      }
      const seat = base.hand.turn;
      if (base.hand.phase === 'act' && turnOptions(base, seat).canDiscard) {
        const hint = suggestDiscard(base, seat);
        expect(hint).not.toBeNull();
        expect(base.hand.players[seat]!.hand.some((t) => kindOf(t) === hint)).toBe(true);
        expect(suggestDiscard(base, seat)).toBe(hint); // cached per state
        hints++;
      }
    }
    expect(hints).toBeGreaterThan(5);
  });

  it('suggests nothing until the network is loaded', () => {
    const s = positions(1, 3)[0]!;
    expect(suggestDiscard(s, s.hand.turn)).toBeNull();
  });
});
