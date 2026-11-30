# Training a neural HK agent

Everything runs locally:
- Node worker processes play matches with the real engine;
- one Python process batches their decisions on the GPU and trains.

The browser isn't involved.

```bash
conda env create -f training/environment.yml   # once (the same `train` env card-collecting uses)
conda activate train                           # needed: puts the env's CUDA / cuDNN DLLs on PATH
npm run train:build                            # bundle the env server → training/dist/hk-env.mjs (train.py also does it)
python -m pytest training/hk -q                # TS ↔ PyTorch parity, int8 export, env protocol, a training smoke run

python training/hk/train.py --name hk1                  # 5,000 updates: 100 imitation + 4,900 self-play
python training/hk/train.py --resume training/runs/hk1  # carry on after a stop (Ctrl-C saves a checkpoint)

# Head-to-head on fresh deals, with a standard error (256 matches ≈ ±9 points per match):
python training/hk/evaluate.py training/runs/hk1/policies/update_05000.hknet heuristic
python training/hk/evaluate.py training/runs/hk1/policies/update_05000.hknet training/runs/hk1/policies/update_01100.hknet
```

The in-training evaluations (64 matches, always the same 32 deals) swing by ±12–20 points per match. Judge checkpoints with `evaluate.py`, and include head-to-heads against past checkpoints: gains against one fixed opponent don't always carry over to others.

Running `envs/train/python.exe` without activating the env leaves `Library/bin` off PATH. cuDNN then fails to load (`Cannot load symbol cudnnGetVersion`).

Outputs go to `training/runs/<name>/`:

| File | What |
|---|---|
| `progress.md` | The readable report, rewritten every 100 updates and after each evaluation: position and ETA, results against the heuristic and against the update-100 imitation snapshot, training stats per 100 updates |
| `train.log` | The console, one line per update (when run as `... > train.log 2>&1`) |
| `metrics.jsonl` | One line per update: losses, entropy, KL, clip fraction, explained variance, win / deal-in rates, timings |
| `evals.jsonl` | The periodic evaluations |
| `policies/update_NNNNN.hknet`, `latest.hknet` | Compact networks the TS runtime loads (`loadHkNet`) |
| `ckpt/latest.pt` | Model, optimiser, snapshot pool, for `--resume` |
| `config.json` | The run's settings |

## What ships

The game plays HK with one network: update 5000 of run `hk1`, copied to `public/policies/hk/hard.hknet` by `npm run ship-policies` (`--run hk1 --update 5000`). (Until 2026-11-30 the game also shipped updates 200 and 1000 as easy and normal levels; there is one strength now.)

| Update | vs the final network | vs the heuristic (old normal level) |
|---|---|---|
| 5000 (shipped) | 0 | +89 ± 6 |
| 1000 | −34 ± 9 | +81 ± 6 |
| 200 | −78 ± 7 | +50 ± 6 |

Points per match, 512 paired-deal matches each. Updates 300–1000 are one strength plateau and 1500–3000 the next. Updates 4500 and 5000 are tied.

The heuristic HK player (`src/core/nn/teacher.ts`) is no longer the game's computer player. It stays as the imitation teacher, the benchmark opponent in the reports (seat kind `heuristic`), and a test driver. Since 2026-11-30 it plays what was its hard level (normal plus a one-draw lookahead at one-away; not measurably stronger). hk1 imitated the old normal level, and the "vs the heuristic" numbers above were measured against it.

## Fair play

The network only ever sees what its seat could see at a real table.

- **Inputs.**
  - `seatView(state, seat)` (`src/core/nn/hkEncode.ts`) copies only what that seat may know: its own tiles and drawn tile, and the public table.
  - It never reads the wall (the tiles to come, the replacement tiles), another player's concealed tiles (starting hand or later), another seat's drawn tile, or another seat's claim answer.
  - `encode` reads nothing but that view.
  - `nn.test.ts` shuffles all of that hidden state, including the other seats' claim options and answers, on hundreds of real positions. It asserts the view and the encoding are bit-for-bit unchanged.
- **Claims are simultaneous.** In a claim window the env asks every seat still deciding at once, from the same state, and applies all the answers afterwards (`vec-env.test.ts` checks this). Asking seats one by one would leak information: the engine closes a window early once nobody left can outrank the best answer, so being asked at all would reveal that the others passed.
- **The value head** reads the same view as the policy. There is no privileged critic.
- **Aux heads (training only):**
  - They learn to predict each opponent's concealed tiles, readiness and waits from the seat's own view, scored against the real hidden hands.
  - Those hands are labels, never inputs. The aux heads aren't exported and never influence a decision. This is learning to read the table, as a player does when hands are revealed.
  - `--aux-coef 0` switches them off.
- **The heuristic teacher** (imitation phase only) reads only its own hand and public information.

## Schedule

1. **Updates 1–100: imitation.**
   - Every seat is the heuristic AI. Each of its decisions is a training example: cross-entropy towards its move, plus the value head on the hand's outcome, plus the aux heads.
   - Without this warm start, self-play has no reward to learn from: random play almost never reaches the 3-faan minimum.
   - The log shows `acc`, the agreement with the teacher on data the network hasn't trained on yet.
2. **Updates 101–5,000: PPO self-play, with no heuristic involvement.** No imitation loss, no KL to the teacher, no heuristic opponents.
   - **Opponents:** 75% of the workers play four copies of the current network. The rest play two seats against one of its own past snapshots, taken every 20 updates (the last 20 are kept; the update-100 snapshot starts the pool).
   - **Reward:** each hand's score change / 32 points. Episodes are hands, with γ = 1 and GAE λ = 0.95.
   - **Deal copies (`--deal-copies 4`):** in self-play and past-self games, every hand is played 4 times from the same state, the same wall and seating, each copy with its own move samples.
     - When all four are done, each seat's result is compared with the average the same seat got in the other three copies: the *deal baseline*. That takes the luck of the tiles out of the learning signal.
     - The match then continues from one copy, picked by the hand count rather than by how it went.
     - The advantage is a blend: `(1 − β)·GAE + β·(return − deal baseline)`, with `--deal-beta` β = 0.5. GAE gives per-step credit through the critic; the deal term has no critic error and no deal luck. Decisions of a hand already trained in an earlier update keep plain GAE.
     - Copies that finish early wait for the rest (at most about a quarter of the time), which is why there are 64 matches per worker.
   - **Optimisation:**
     - 65,536 decisions per update (hk1 used 16,384), 3 epochs, minibatch 4,096;
     - clip 0.2, early stop past 1.5 × the 0.03 KL target, Huber value loss;
     - entropy bonus 0.01 → 0.002, grad clip 1.0, aux weight 0.1;
     - Adam 3e-4 with cosine decay to 1e-4. hk1 decayed to 3e-5 and the policy all but stopped moving after update ~4000 (KL ≈ 0.001).
   - **Danger head (`--danger 32`, `--danger-coef 0.5`):** for every tile kind, the network predicts whether next / across / prev could win on it if it discarded that kind now (minimum faan included), and what that would cost it (截糊 and 包 as the engine settles them).
     - It is trained on exact labels from the hidden hands, computed by `dealInCost` / `canRonOn` in the engine (labels only; the network still sees just its seat's view). Every decision gets a target, unlike deal-ins in the reward, which are rare and noisy.
     - Its four outputs feed the per-kind policy term, so the discard choice reads them directly.
     - The console shows its mean predicted chance on discards that would deal in vs on safe ones (`danger 0.xx/0.0xx`).
     - Why: in hk1's self-play, 70% of the shipped network's deal-ins had a safe tile that kept its shanten, worth up to ~1.5 points per seat per hand (an upper bound: it ignores acceptance and hand value).
   - **Weight averaging (`--ema 0.99`):** an exponential moving average of the weights over self-play updates (a window of roughly 100 updates). It is exported as `policies/update_NNNNN_ema.hknet` beside each snapshot, measured against the current network at every evaluation, and kept in checkpoints.
   - **Cost:** with these defaults an update takes several times longer than hk1's ~3 s. Pick `--updates` with that in mind; I'd measure the first few updates before committing to a length.
3. **Evaluation (measurement only; it never feeds training).**
   - **The benchmark: against the shipped network** (`--ref-net`, default `public/policies/hk/hard.hknet`). Every 100 updates, 512 paired matches (about ±7.5 points per match) on the same deals each time. A warm start also measures its starting network, which should sit at about 0.
     - The headline in `progress.md` is points per match ahead of the shipped network, ± one standard error, plus the trend and the best update so far.
     - The best update's file is copied to `policies/best.hknet`.
   - Every 100 updates: 64 paired-seed matches (each seed twice, seats swapped) against the heuristic AI, and against the update-100 imitation snapshot. The second measures how far self-play has moved past the starting point.
   - The network plays greedily.
   - **Points per match** (network seats minus opponent seats) is the headline. It's also what training maximises: the reward is each hand's score change, not whether the hand was won.
   - Where the points come from, per side:
     - win %, points per win, average winning faan, and the share of wins at 6+ faan;
     - deal-in %, and points lost per deal-in;
     - points paid on the other side's wins: self-draw shares, 半銃 bystander shares, and 包. This is where denying big hands shows up.
   - The update-100 snapshot is also played against the heuristic once, to give the imitation baseline.
   - On `--resume`, the restored network is evaluated right away.
   - With `--ema`, the averaged weights play the current ones.

**Tried once and not shipped — run hk2:** a warm start from hk1 with the defaults above. Updates 1000–2000 averaged about −20 points per match against the shipped network. By the end it was back to level: +0.7 ± 2.6 over 4,096 fresh-deal matches. The defaults' entropy bonus and learning rate are tuned for training from scratch, and they pushed a converged policy back into exploring. A warm start wants gentler schedules (for example `--lr 1e-4 --lr-final 5e-5 --ent 0.003`), and probably the shipped network kept in the opponent pool.

**Warm start (`--init-from training/runs/hk1/ckpt/latest.pt`):** begin from a finished run instead of from imitation.
- It takes the run's weights, its update-100 imitation snapshot (for the "vs imitation" evaluation) and its opponent pool, and skips imitation.
- A network trained without a danger head gains one whose inputs to the policy start at zero, so it begins playing exactly like the source and learns to use the head.

**Averaging finished checkpoints** (no training): `training/hk/average.py` averages a run's saved snapshots (`--ckpt …/latest.pt --last N`, full precision) or any `.hknet` files. Measure the result with `evaluate.py`.

## Speed

Measured on this machine (Xeon w5-2445 10C/20T, RTX A2000 12 GB): about **3 s per update**, so 5,000 updates take about 4 hours. Where the speed comes from:

- **Env workers:** 16 Node processes × 48 matches (`vec-env.ts`), served in 4 groups, so the GPU decides for one group while the others play.
- **Faster engine and encoder** (results identical, guarded by tests):
  - shanten folds its groups through a tiny table;
  - draws that can't help are skipped;
  - the engine shares the immutable config and history between states instead of copying them.
- **Sparse binary transport:** an observation is 7,780 floats but only ~6% non-zero. Workers send (index, value) pairs as raw bytes after a JSON header, and the GPU scatters them back.
- **bf16 everywhere:** autocast for training (2.4× faster than fp32 here), and a bf16 acting copy of the network replayed through CUDA graphs, one launch per batch.
- **Overlap:** update k trains in a background thread on its own CUDA stream while update k+1 is collected. The policy is at most one update behind; every decision stores the log-probability of the policy that made it, so PPO's ratios stay exact.

Knobs:
- `--workers` and `--envs` set the CPU side.
- `--samples` and `--epochs` set the GPU work per update.
- `--precision fp16|tf32` is available if bf16 misbehaves.

## Network and files

| File | What |
|---|---|
| `src/core/nn/hkEncode.ts` | `seatView` → `encode`: 201 tile planes × 34 kinds + 946 globals. `ENCODER_VERSION`. |
| `src/core/nn/hkActions.ts` | 78 action slots, `legalMask`, `decodeSlot`, `slotOf`. `ACTION_SPACE_VERSION`. |
| `src/core/nn/hkNet.ts` | The forward pass in TS, the `.hknet` file format (`writeHkNet` / `readHkNet`), masked sampling, `netAction`. |
| `training/hk/model.py` | The same network in PyTorch, plus aux heads; `export_net` / `read_net` / `quantized_copy`. |
| `training/hk/vec-env.ts`, `env-server.ts` | Batched matches and their stdio protocol. |
| `training/hk/env_client.py` | The Python side of that protocol. |
| `training/hk/train.py` | The trainer. |
| `training/hk/test_model.py` | The Python tests. |

**The network.** A 1-D ResNet over the 34 tile kinds:
1. Stem: conv3 over the planes, plus the globals projected per channel → 128 channels.
2. 6 residual blocks, which start as the identity; no normalisation.
3. A 1×1 conv down to 32 channels, flattened, joined with a 256-unit global embedding → 512.
4. Heads: policy (78 logits, plus a per-kind term on the discard and kong slots), value, and aux (training only).

1.83M exported parameters.

**The `.hknet` file.**
- **Layout:** `'HKN2'`, then a JSON header (shapes, dtypes, offsets, config, versions), then the data.
- **Weights:** int8, with one float32 scale per output row. Biases are float32.
- **Size:** 1.85 MB, against 7.3 MB as float32 and 9.8 MB as the earlier base64 JSON.
- **Learning is unaffected:** training keeps float32 master weights, and only the exported file is rounded. Every export logs how closely the int8 file plays like the float network on that update's positions (`int8_agreement`, `int8_kl`). On a test network: 100% the same moves, KL ~1e-6.
- **Other storage:** `writeHkNet` / `export_net` can also write f16 or f32.
