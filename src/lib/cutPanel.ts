import { formatPct, formatToPar } from "./format";
import type { LivePoolPlayer, LiveProjectedCut } from "./liveModelTypes";
import { isWithdrawnGolfer } from "./playerList";

// What the golf cut panel leading Players says: the likeliest cut score, and the owned golfers piled
// on their score to par against the Cut distribution. A golfer without a score has no dot, which is not
// a dot on even par; a withdrawn golfer cannot make the cut, so has none either.

export interface CutDot {
  key: string;
  name: string;
  ownershipPct: number;
  /** How much of the ownership colour the dot takes, in percent: more the more owned. */
  strength: number;
}

export interface CutColumn {
  scoreToPar: number;
  /** This score's chance of being the cut; null outside the Cut distribution. */
  pct: number | null;
  likeliest: boolean;
  /** Most owned first, which is the bottom of the pile. */
  dots: CutDot[];
}

export interface CutView {
  headline: string;
  chance: string;
  /** Owned golfers with a score, and those of them on or inside the likeliest; null with none. */
  count: { inside: number; owned: number } | null;
  /** One per score to par, lowest first, with no gaps. */
  columns: CutColumn[];
  /** The tallest pile. */
  most: number;
  description: string;
}

/** A chance in whole percent; one too small to round up to 1 is not called 0. */
export function wholeChance(pct: number): string {
  return pct > 0 && pct < 0.5 ? "<1" : String(Math.round(pct));
}

const golfers = (count: number) => (count === 1 ? "golfer" : "golfers");

interface Scored {
  player: LivePoolPlayer;
  ownershipPct: number;
  scoreToPar: number;
}

/** The owned golfers to draw, most owned first, and how many owned ones are left out as withdrawn. */
function ownedScores(pool: LivePoolPlayer[]) {
  const scored: Scored[] = [];
  let withdrawn = 0;
  for (const player of pool) {
    const { ownershipPct } = player;
    if (ownershipPct === null || ownershipPct <= 0) continue;
    if (isWithdrawnGolfer(player)) {
      withdrawn += 1;
      continue;
    }
    const scoreToPar = player.liveGolf?.scoreToPar ?? null;
    if (scoreToPar === null) continue;
    scored.push({ player, ownershipPct, scoreToPar: Math.round(scoreToPar) });
  }
  scored.sort((a, b) => b.ownershipPct - a.ownershipPct);
  return { scored, withdrawn };
}

function describe(view: Omit<CutView, "description">, withdrawn: number) {
  const chances = view.columns.flatMap((column) =>
    column.pct === null
      ? []
      : [`${formatToPar(column.scoreToPar)} ${formatPct(column.pct)}`],
  );
  const piles = view.columns.flatMap((column) =>
    column.dots.length === 0
      ? []
      : [`${formatToPar(column.scoreToPar)} ${column.dots.length}`],
  );
  const sentences = [`Chance of the cut by score: ${chances.join(", ")}.`];
  if (view.count) {
    const { inside, owned } = view.count;
    sentences.push(
      `Owned golfers by score: ${piles.join(", ")}. ${inside} of ${owned} inside ${view.headline}.`,
    );
  }
  if (withdrawn > 0)
    sentences.push(`${withdrawn} withdrawn ${golfers(withdrawn)} left out.`);
  return sentences.join(" ");
}

export function cutPanel(
  cut: LiveProjectedCut,
  pool: LivePoolPlayer[],
): CutView {
  const { scored, withdrawn } = ownedScores(pool);
  const likeliest = Math.round(cut.likeliest.scoreToPar);
  const chances = new Map(
    cut.distribution.map((entry) => [Math.round(entry.scoreToPar), entry.pct]),
  );
  const scores = [...chances.keys(), ...scored.map((row) => row.scoreToPar)];
  const lowest = Math.min(...scores);
  const top = scored[0]?.ownershipPct ?? 0;

  const columns: CutColumn[] = Array.from(
    { length: Math.max(...scores) - lowest + 1 },
    (_, index) => {
      const scoreToPar = lowest + index;
      return {
        scoreToPar,
        pct: chances.get(scoreToPar) ?? null,
        likeliest: scoreToPar === likeliest,
        dots: scored
          .filter((row) => row.scoreToPar === scoreToPar)
          .map(({ player, ownershipPct }) => ({
            key: player.key,
            name: player.name,
            ownershipPct,
            strength: Math.round(18 + 82 * Math.sqrt(ownershipPct / top)),
          })),
      };
    },
  );
  const view = {
    headline: formatToPar(likeliest),
    chance: `${wholeChance(cut.likeliest.pct)}%`,
    count:
      scored.length === 0
        ? null
        : {
            inside: scored.filter((row) => row.scoreToPar <= likeliest).length,
            owned: scored.length,
          },
    columns,
    most: Math.max(0, ...columns.map((column) => column.dots.length)),
  };
  return { ...view, description: describe(view, withdrawn) };
}
