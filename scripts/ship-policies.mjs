// Copies the HK network the game ships from a training run into
// public/policies/hk/hard.hknet.
//
//   npm run ship-policies                          # update 5000 of training/runs/hk1
//   npm run ship-policies -- --run <run> --update 4500
//
// Update 5000 of hk1 is the strongest checkpoint (paired seeds, 512 matches;
// 4500 and 5000 are tied, earlier ones lose to it). See training/README.md.

import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = Object.fromEntries(process.argv.slice(2).map((a, i, all) => (a.startsWith('--') ? [a.slice(2), all[i + 1]] : null)).filter(Boolean));
const run = args.run ?? 'hk1';
const update = Number(args.update ?? 5000);

mkdirSync(join(root, 'public/policies/hk'), { recursive: true });
const from = join(root, 'training/runs', run, 'policies', `update_${String(update).padStart(5, '0')}.hknet`);
if (!existsSync(from)) throw new Error(`${from} doesn't exist`);
copyFileSync(from, join(root, 'public/policies/hk/hard.hknet'));
console.log(`hard.hknet ← ${run} update ${update}`);
