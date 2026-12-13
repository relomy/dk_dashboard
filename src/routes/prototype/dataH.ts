// PROTOTYPE (throwaway): H's player shape = G's plus salary and projection.
// FLAG: salaries are hand-picked DK-like values; projections are mock. Per Part 1 of the data check, golf has no
// rt_projection in any golden or prod capture, so golfers carry none; and a few team-sport players have none to
// exercise the gray "no projection" pill.
import type { Mode } from "./data";
import { playersForSport, type GPlayer, type Sport } from "./dataG";

export interface HPlayer extends GPlayer {
  /** DK salary in dollars. */
  salary: number;
  /** Projected final FP (producer `rt_projection`); null when the producer sends none. */
  projection: number | null;
}

/** name -> [salary, projected final FP or null]. */
const SALARY_PROJ: Record<string, [number, number | null]> = {
  // NBA
  "Trae Young": [7000, 28.4],
  "Coby White": [6400, 34.5],
  "Myron Gardner": [3100, 11.8],
  "Anthony Davis": [9300, 33.0],
  "Moussa Diabate": [5500, null],
  "Bones Hyland": [5900, 38.0],
  "LeBron James": [7600, 36.2],
  "Charles Bassey": [5000, 27.0],
  // NFL
  "Josh Allen": [7500, 31.2],
  "Saquon Barkley": [7100, 26.0],
  "Bijan Robinson": [6900, 19.4],
  "Khalil Shakir": [5500, 17.5],
  "Keon Coleman": [4700, 11.0],
  "Tyreek Hill": [6200, 36.0],
  "Travis Kelce": [5100, null],
  "Derrick Henry": [6400, 33.0],
  Eagles: [4100, 10.5],
  // Golf: no projection exists
  "Scottie Scheffler": [10400, null],
  "Rory McIlroy": [9600, null],
  "Xander Schauffele": [9300, null],
  "Ludvig Aberg": [7900, null],
  "Tommy Fleetwood": [6900, null],
  "Wyndham Clark": [6600, null],
};

export function playersForH(sport: Sport, mode: Mode): HPlayer[] {
  const out: HPlayer[] = [];
  for (const p of playersForSport(sport, mode)) {
    const [salary, projection] = SALARY_PROJ[p.name] ?? [5000, null];
    const h: HPlayer = { ...p, salary, projection };
    // Golfers who haven't teed off: the tee time moves from the clock slot into line 2.
    if (sport === "golf" && p.status === "pre-game") {
      h.stats = `Tee ${p.clock ?? "–"} · ${p.stats.split(" · ").at(-1) ?? ""}`;
      h.clock = null;
    }
    out.push(h);
  }
  return out;
}
