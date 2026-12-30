import { type CSSProperties, useEffect, useState } from "react";
import "./loading.css";
import { teamColor } from "./ui";

const TEMPLE = `
.........s.........
.......sssss.......
.....sssbbbsss.....
...sssbbbbbbbsss...
.sssssssssssssssss.
.sbbsbbsbsbsbbsbbs.
.sssssssssssssssss.
.ss.ss.......ss.ss.
.ss.ssfffffffss.ss.
.ss.ssfffffffss.ss.
.ss.ssfffffffss.ss.
.ss.ssfffffffss.ss.
.ss.ssfffffffss.ss.
.sssssssssssssssss.
sssssssssssssssssss`.trim().split("\n");

const BRIEF = `
ooooooooooo
ppppppppppp
bbbbbbbbbbb
ppppppppppp
ppiiiiiiipp
ppiiiiiiipp
ppppppppppp
ppppbbbpppp
pplllllllpp
ppppppppppp
ppppbbbpppp
pplllllllpp
ppppppppppp
ppppbbbpppp
ppplllllppp
ppppppppppp
bbbbbbbbbbb
ooooooooooo`.trim().split("\n");

const BRIEF_LEFT = (TEMPLE[0].length - BRIEF[0].length) / 2;
const BRIEF_TOP = (TEMPLE.length - BRIEF.length) / 2;
const SHUFFLE = 67;
const CONTINUES_WITHIN = 500;

const stones = TEMPLE.flatMap((row, y) => [...row].map((kind, x) => ({ kind, x, y }))).filter(({ kind }) => kind !== ".");
const cells = BRIEF.flatMap((row, y) => [...row].map((ink, x) => ({ ink, x, y })));

const TILES = stones.map(({ kind, x, y }, i) => {
  const cell = cells[(i * SHUFFLE) % stones.length];
  const angle = i * 2.4;
  return {
    className: `${kind} from-${cell.ink}`,
    style: {
      ...teamColor(x),
      left: `${x}em`, top: `${y}em`,
      "--x": `${cell.x + BRIEF_LEFT - x}em`, "--y": `${cell.y + BRIEF_TOP - y}em`,
      "--burst-x": `${Math.cos(angle) * (5 + (i % 9))}em`, "--burst-y": `${Math.sin(angle) * (4 + (i % 7))}em`, "--burst-z": `${(i % 11) * 1.6 - 4}em`,
      "--turn": `${(i % 2 ? 1 : -1) * (200 + (i % 5) * 60)}deg`,
      "--late": (TEMPLE.length - y) / TEMPLE.length + (i % 4) / 12,
      "--shade": `${(i * 37) % 60}%`,
      "--column": x,
    } as CSSProperties,
  };
});

let startedAt = -Infinity;
let lastSeenAt = -Infinity;

// why: signing in and then fetching the page show one loader each, and the second picks up where the first stopped.
function startOrContinue() {
  const now = performance.now();
  if (now - lastSeenAt > CONTINUES_WITHIN) startedAt = now;
  lastSeenAt = now;
  return startedAt - now;
}

export function Loading() {
  const [offset] = useState(startOrContinue);
  useEffect(() => () => { lastSeenAt = performance.now(); }, []);
  return (
    <div className="loading" role="status" aria-label="Loading" style={{ "--offset": `${offset}ms` } as CSSProperties}>
      <div aria-hidden="true">
        {TILES.map((tile, i) => <i key={i} {...tile} />)}
      </div>
    </div>
  );
}
