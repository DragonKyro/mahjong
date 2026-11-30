// "Learn to play": mahjong from zero, mostly pictures. Teaches Hong Kong style
// (the app's default) and ends with what the other three change. Faan values
// and the minimum come from the HK rules data, like everything else.

import type { ReactNode } from 'react';
import { parseKinds, type Kind } from '@/core/tiles';
import type { VariantId } from '@/core/variants';
import { DEFAULT_HK_RULES, FAAN_TABLE, type FaanId } from '@/core/variants/hk';
import { Tile } from './Tile';

const kinds = (text: string): Kind[] => parseKinds(text);

/** A row of tiles with a caption under it — one set, one pair, one example. */
function Group({ tiles, label, bad, className = '' }: { tiles: string; label?: ReactNode; bad?: boolean; className?: string }) {
  return (
    <figure className={`group ${bad ? 'bad' : ''} ${className}`}>
      <span className="tiles">
        {kinds(tiles).map((k, i) => (
          <Tile key={i} kind={k} />
        ))}
      </span>
      {label && <figcaption>{label}</figcaption>}
    </figure>
  );
}

/** One family of tiles, each with its name under it. */
function Family({ title, zh, tiles, names, note }: { title: string; zh: string; tiles: string; names: string[]; note?: string }) {
  return (
    <div className="family">
      <h4>
        {title} <span className="cjk muted">{zh}</span>
      </h4>
      <div className="named">
        {kinds(tiles).map((k, i) => (
          <figure key={i}>
            <Tile kind={k} />
            <figcaption>{names[i]}</figcaption>
          </figure>
        ))}
      </div>
      {note && <p className="muted small">{note}</p>}
    </div>
  );
}

const NUMBERS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

function faan(id: FaanId): { zh: string; en: string; value: number } {
  const e = FAAN_TABLE.find((x) => x.id === id)!;
  return { zh: e.zh, en: e.en, value: DEFAULT_HK_RULES.faan[id] };
}

const FAAN_EXAMPLES: { id: FaanId; tiles?: string; when: string }[] = [
  { id: 'dragonPong', tiles: '777z', when: 'a pong of any dragon' },
  { id: 'seatWind', tiles: '111z', when: 'a pong of your own seat’s wind' },
  { id: 'selfDraw', when: 'you drew the winning tile yourself' },
  { id: 'seatFlower', tiles: '1f', when: 'a flower or season with your seat’s number' },
  { id: 'commonHand', tiles: '123m 456p 789s 234s 55m', when: 'every set is a chow' },
  { id: 'allTriplets', tiles: '111m 555p 999s 222z 77z', when: 'every set is a pong' },
  { id: 'mixedOneSuit', tiles: '123p 456p 789p 555z 11z', when: 'one suit plus winds / dragons' },
  { id: 'allOneSuit', tiles: '123s 345s 678s 999s 22s', when: 'one suit and nothing else' },
];

export function LearnPage({ open }: { open: (v: VariantId) => void }) {
  const min = DEFAULT_HK_RULES.minFaan;
  const mixed = faan('mixedOneSuit');
  const dragon = faan('dragonPong');
  return (
    <div className="learn">
      <section className="panel">
        <h2>Learn to play</h2>
        <p>
          Mahjong is a game for four players, a bit like rummy with tiles. Everyone holds <b>13 tiles</b>. On your turn you take one tile and throw one away. The first to
          turn their tiles into a winning hand — <b>four sets and a pair</b> — wins.
        </p>
        <div className="hand-diagram">
          <Group tiles="123m" label="set" />
          <Group tiles="555p" label="set" />
          <Group tiles="789s" label="set" />
          <Group tiles="111z" label="set" />
          <Group tiles="77z" label="pair" />
        </div>
        <p className="muted small center">A winning hand: 14 tiles — your 13 plus the one that finishes it.</p>
      </section>

      <section className="panel">
        <h3>1 · The tiles</h3>
        <p>Three suits numbered 1 to 9, plus winds and dragons. There are four of every tile.</p>
        <Family title="Characters" zh="萬" tiles="123456789m" names={NUMBERS} note="The top shows the number in Chinese: 一 二 三 四 五 六 七 八 九." />
        <Family title="Dots" zh="筒" tiles="123456789p" names={NUMBERS} note="Count the circles." />
        <Family title="Bamboo" zh="索" tiles="123456789s" names={NUMBERS} note="Count the sticks. The 1 is a bird." />
        <div className="family-pair">
          <Family title="Winds" zh="風" tiles="1234z" names={['East', 'South', 'West', 'North']} />
          <Family title="Dragons" zh="三元" tiles="567z" names={['White', 'Green', 'Red']} note="The white dragon is a blank frame." />
        </div>
        <Family
          title="Flowers and seasons"
          zh="花"
          tiles="12345678f"
          names={['1', '2', '3', '4', '1', '2', '3', '4']}
          note="Bonus tiles, one of each. When you draw one it’s put aside face up and you draw again — they add points but are never part of a set."
        />
      </section>

      <section className="panel">
        <h3>2 · Sets</h3>
        <div className="sets">
          <div className="set-card">
            <h4>
              Chow <span className="cjk muted">上</span>
            </h4>
            <p>Three in a row, in one suit.</p>
            <Group tiles="345p" label="✓ 3 4 5 dots" />
            <div className="nots">
              <Group tiles="891s" label="✗ no wrapping" bad />
              <Group tiles="4m5p6s" label="✗ mixed suits" bad />
              <Group tiles="123z" label="✗ not winds" bad />
            </div>
          </div>
          <div className="set-card">
            <h4>
              Pong <span className="cjk muted">碰</span>
            </h4>
            <p>Three of the same tile — any tile, winds and dragons too.</p>
            <Group tiles="111z" label="✓ three East" />
            <Group tiles="777s" label="✓ three 7 bamboo" />
          </div>
          <div className="set-card">
            <h4>
              Kong <span className="cjk muted">槓</span>
            </h4>
            <p>All four of a tile. It counts as one set, and you draw an extra tile to make up for it.</p>
            <Group tiles="2222m" label="✓ four 2 characters" />
          </div>
          <div className="set-card">
            <h4>
              Pair <span className="cjk muted">眼</span>
            </h4>
            <p>Two of the same tile. A winning hand has exactly one.</p>
            <Group tiles="66z" label="✓ two green dragons" />
          </div>
        </div>
      </section>

      <section className="panel">
        <h3>3 · A turn</h3>
        <ol className="flow">
          <li>
            <span className="art">
              <Tile kind={null} />
            </span>
            <b>Draw</b>
            <span>Take the next tile from the wall.</span>
          </li>
          <li>
            <span className="art">
              <Tile kind={kinds('5s')[0]!} className="lift" />
            </span>
            <b>Throw one</b>
            <span>Click a tile to throw it into the middle.</span>
          </li>
          <li>
            <span className="art">
              <Tile kind={kinds('5s')[0]!} className="last" />
            </span>
            <b>Others may take it</b>
            <span>If it helps someone, they can claim it (next section).</span>
          </li>
          <li>
            <span className="art turn-arrow" aria-hidden>
              ↺
            </span>
            <b>Next player</b>
            <span>Otherwise the player on your right goes.</span>
          </li>
        </ol>
        <p className="muted small">The dealer starts with 14 tiles, so they skip the draw on their first turn.</p>
      </section>

      <section className="panel">
        <h3>4 · Taking someone else’s tile</h3>
        <p>When a tile is thrown you can grab it to finish a set. The set is then laid face up for everyone to see, and you throw a tile straight away.</p>
        <div className="claims">
          <div className="claim-demo">
            <h4>
              Pong <span className="cjk muted">碰</span> — from anyone
            </h4>
            <div className="equation">
              <Group tiles="55p" label="in your hand" />
              <span className="op">+</span>
              <Group tiles="5p" label="anyone throws" className="thrown" />
              <span className="op">=</span>
              <Group tiles="555p" label="pong" />
            </div>
          </div>
          <div className="claim-demo">
            <h4>
              Chow <span className="cjk muted">上</span> — only from the player on your left
            </h4>
            <div className="equation">
              <Group tiles="34s" label="in your hand" />
              <span className="op">+</span>
              <Group tiles="5s" label="your left throws" className="thrown" />
              <span className="op">=</span>
              <Group tiles="345s" label="chow" />
            </div>
          </div>
        </div>
        <p>
          <b>Winning</b> on someone’s tile works from anyone. If two players want the same tile, a win beats a pong or kong, which beats a chow. You can always <b>pass</b> (過).
        </p>
      </section>

      <section className="panel">
        <h3>5 · One tile away</h3>
        <p>
          When one more tile would finish your hand you are <b>ready</b> (聽). The game lists the tiles you’re waiting for at the bottom of the table.
        </p>
        <div className="equation ready">
          <Group tiles="123m" />
          <Group tiles="456p" />
          <Group tiles="789s" />
          <Group tiles="45s" />
          <Group tiles="77z" />
          <span className="op">waits on</span>
          <Group tiles="3s" label="or" className="thrown" />
          <Group tiles="6s" className="thrown" />
        </div>
        <p>
          You win by drawing it yourself (<span className="cjk">自摸</span>, everyone pays) or when someone throws it (<span className="cjk">食糊</span>, mostly the thrower pays).
        </p>
      </section>

      <section className="panel">
        <h3>6 · Points: faan (番)</h3>
        <p>
          In Hong Kong style a winning hand must also be worth at least <b>{min} faan</b>. Faan come from what’s in the hand and how you won; the game adds them up and shows
          the total on the Win button. More faan, bigger payout.
        </p>
        <table className="faan learn-faan">
          <tbody>
            {FAAN_EXAMPLES.map((x) => {
              const f = faan(x.id);
              return (
                <tr key={x.id}>
                  <td>
                    <b>{f.en}</b> <span className="cjk muted">{f.zh}</span>
                    <div className="muted small">{x.when}</div>
                  </td>
                  <td className="ex">{x.tiles && <Group tiles={x.tiles} />}</td>
                  <td className="num">+{f.value}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <div className="worked">
          <Group tiles="234p" />
          <Group tiles="567p" />
          <Group tiles="888p" />
          <Group tiles="777z" />
          <Group tiles="99p" />
          <p>
            Dots plus a pong of red dragons: {mixed.en} {mixed.value} + {dragon.en} {dragon.value} = <b>{mixed.value + dragon.value} faan</b>
            {mixed.value + dragon.value >= min ? ' — enough to win.' : '.'}
          </p>
        </div>
        <p className="muted small">The full list is on the Hong Kong tab.</p>
      </section>

      <section className="panel">
        <h3>7 · Seats and winds</h3>
        <div className="seats-diagram">
          <div className="seat top">
            Across <span className="cjk">對家</span>
          </div>
          <div className="seat left">
            Left <span className="cjk">上家</span>
            <small>plays before you</small>
          </div>
          <div className="seat mid" aria-hidden>
            ↺
          </div>
          <div className="seat right">
            Right <span className="cjk">下家</span>
            <small>plays after you</small>
          </div>
          <div className="seat bottom you">You</div>
        </div>
        <p>
          Turns go around the table to the right. Each seat has a wind: the dealer is always <b>East</b> (<span className="cjk">東</span>), then South, West and North in turn
          order. If the dealer wins they deal again; otherwise the deal passes to the right. A pong of your seat’s wind, or of the round’s wind (shown in the middle of the
          table), is worth faan.
        </p>
      </section>

      <section className="panel">
        <h3>8 · At this table</h3>
        <ul className="legend">
          <li>
            <span className="art drawn-demo">
              <Tile kind={kinds('2m')[0]!} />
              <Tile kind={kinds('3m')[0]!} />
              <Tile kind={kinds('9p')[0]!} className="gap" />
            </span>
            <span>Your hand is along the bottom. The tile set apart on the right is the one you just drew.</span>
          </li>
          <li>
            <span className="art">
              <Tile kind={kinds('9p')[0]!} className="hint" />
            </span>
            <span>A dashed gold ring is the computer’s <b>suggested discard</b>. Turn it off with “Suggest a discard, show waits” in the side panel.</span>
          </li>
          <li>
            <span className="art">
              <Tile kind={kinds('4s')[0]!} className="last" />
            </span>
            <span>A gold outline in the middle marks the last tile thrown. When it pulses, you can take it — buttons appear at the bottom.</span>
          </li>
          <li>
            <span className="art">
              <span className="btn-demo">碰 Pong</span>
            </span>
            <span>Buttons appear only when you can win, pong, chow or kong. Pass (過) skips.</span>
          </li>
        </ul>
      </section>

      <section className="panel">
        <h3>The four styles</h3>
        <p>This guide teaches Hong Kong style. The others change a few things:</p>
        <table className="faan styles">
          <tbody>
            <tr>
              <td>
                <b>Hong Kong</b>
              </td>
              <td>13 tiles, four sets and a pair, at least {min} faan.</td>
              <td>
                <button type="button" className="btn small" onClick={() => open('hk')}>
                  Full rules
                </button>
              </td>
            </tr>
            <tr>
              <td>
                <b>Taiwanese</b>
              </td>
              <td>16 tiles, five sets and a pair. Any complete hand wins; the dealer’s payments are bigger.</td>
              <td>
                <button type="button" className="btn small" onClick={() => open('taiwan')}>
                  Full rules
                </button>
              </td>
            </tr>
            <tr>
              <td>
                <b>Japanese Riichi</b>
              </td>
              <td>No flowers. A win needs at least one scoring pattern (yaku). When ready with no taken tiles you can declare riichi for extra points.</td>
              <td>
                <button type="button" className="btn small" onClick={() => open('riichi')}>
                  Full rules
                </button>
              </td>
            </tr>
            <tr>
              <td>
                <b>American</b>
              </td>
              <td>Your hand must match one on a card of patterns. Jokers fill in for tiles, players swap tiles before play (the Charleston), and there are no chows.</td>
              <td>
                <button type="button" className="btn small" onClick={() => open('american')}>
                  Full rules
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </section>
    </div>
  );
}
