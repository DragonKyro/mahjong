// Loads the trained network that plays each neural variant (HK today): a
// ~1.9 MB file under public/policies/<variant>/hard.hknet, fetched on first use
// and registered with the core AI (src/core/ai/neural.ts). The network runtime
// itself is a separate chunk, so heuristic variants never download it.

import { neuralPlayer, registerNeural } from '@/core/ai/neural';
import type { VariantId } from '@/core/variants';

const FILES: Partial<Record<VariantId, string>> = {
  hk: 'policies/hk/hard.hknet',
};

const inflight = new Map<VariantId, Promise<void>>();

/** Fetch and register the variant's network; resolves at once if it's already there. */
export function loadPolicy(variant: VariantId): Promise<void> {
  if (neuralPlayer(variant)) return Promise.resolve();
  const file = FILES[variant];
  if (!file) return Promise.reject(new Error(`no ${variant} network`));
  let pending = inflight.get(variant);
  if (!pending) {
    pending = (async () => {
      const url = `${import.meta.env.BASE_URL}${file}`;
      const res = await fetch(url);
      if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
      const bytes = await res.arrayBuffer();
      const { loadHkPlayer } = await import('@/core/nn/hkPlayer');
      registerNeural(variant, loadHkPlayer(bytes));
    })().finally(() => inflight.delete(variant));
    inflight.set(variant, pending);
  }
  return pending;
}
