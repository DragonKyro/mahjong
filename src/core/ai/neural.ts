// Neural computer players. A variant listed in NEURAL_VARIANTS is played by
// a trained network instead of a heuristic AI: one network per variant,
// loaded by the app (src/store/policies.ts) and registered here, so core code
// never imports the network runtime and the bundle only pays for it when a
// neural variant is actually played.
//
// The registry is the one piece of module state in core: a plain lookup table
// filled before a match starts. `chooseAction` throws if the network is
// missing, so a forgotten load fails loudly instead of playing badly.

import type { Action, MatchConfig, MatchState } from '../engine';
import type { Kind } from '../tiles';
import type { VariantId } from '../variants';

export interface NeuralPlayer {
  /** The move for `seat`, or null when the game isn't waiting on it. Deterministic for a given state. */
  act(s: MatchState, seat: number): Action | null;
  /** The discard this player would make now (the UI hint), or null. */
  hint(s: MatchState, seat: number): Kind | null;
  /** What the file says about itself (training update, run). */
  meta: Record<string, unknown>;
}

/** Variants whose computer players are networks. */
export const NEURAL_VARIANTS: ReadonlySet<VariantId> = new Set<VariantId>(['hk']);

const players = new Map<VariantId, NeuralPlayer>();

export function registerNeural(variant: VariantId, player: NeuralPlayer): void {
  players.set(variant, player);
}

export function neuralPlayer(variant: VariantId): NeuralPlayer | null {
  return players.get(variant) ?? null;
}

/** Forget every registered player (tests). */
export function clearNeural(): void {
  players.clear();
}

/** Whether this match's computer seats are played by a network (a neural variant with any computer seat). */
export function needsNetwork(config: MatchConfig): boolean {
  return NEURAL_VARIANTS.has(config.variant) && config.seats.some((seat) => seat.ai);
}
