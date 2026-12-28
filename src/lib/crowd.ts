import type { CrowdEntry } from "./crowdLayout";
import type {
  LiveModel,
  LiveStandingsRow,
  LiveTrain,
  LiveVip,
} from "./liveModelTypes";
import { signedMargin, trainStanding, vipStanding } from "./panel";
import { entryCount, STANDINGS_LIMIT } from "./panelFacts";

// Who is in the crowd, and what it says: entries from the standings and VIPs, the axis counts, the
// readout for a score and the text description.

const cents = (value: number) => Math.round(value * 100) / 100;
const count = (value: number) => value.toLocaleString("en-US");

export interface CrowdData {
  entries: CrowdEntry[];
  /** Set before the start: how many are entered, in words around the figure. */
  level: { lead: string; figure: string; rest: string } | null;
  /** Null before the start and without a cash line. */
  cashLine: number | null;
  /** Set when the standings stop short of the field. */
  cut: { floor: number; shown: number; field: number } | null;
  /** Entries at or above the line, and below; null when the feed cannot say. */
  sides: { above: number; below: number } | null;
  /** Known score and rank pairs, for ranks where the standings stop. */
  anchors: Array<{ score: number; rank: number }>;
  /** Whether any VIP is tracked, so the note can name them. */
  hasVips: boolean;
}

/** The score a VIP stands at: their points, else the cash line plus their margin. */
export function vipScore(model: LiveModel, vip: LiveVip): number | null {
  const position = vipStanding(model, vip);
  if (position.kind === "no-score") return null;
  if (vip.points !== null) return vip.points;
  const line = model.cashLine.points;
  return position.kind === "margin" && line !== null
    ? cents(line + position.margin)
    : null;
}

/** Each VIP's standings row, by entry key, then by name among the rows no VIP has taken. */
function vipRows(vips: LiveVip[], rows: LiveStandingsRow[]) {
  const taken = new Map<string, number>();
  const found = new Set<number>();
  const claim = (match: (row: LiveStandingsRow, vip: LiveVip) => boolean) => {
    vips.forEach((vip, index) => {
      if (found.has(index)) return;
      const row = rows.find((r) => !taken.has(r.key) && match(r, vip));
      if (!row) return;
      taken.set(row.key, index);
      found.add(index);
    });
  };
  claim((row, vip) => row.key === vip.key);
  claim((row, vip) => row.name === vip.name && row.points === vip.points);
  return { taken, found };
}

function levelWords(
  entered: number | null,
  max: number | null,
): NonNullable<CrowdData["level"]> {
  const total = entered ?? max;
  if (total === null)
    return { lead: "Entries not in the feed", figure: "", rest: "" };
  return {
    lead: entered === null ? "Up to " : "",
    figure: count(total),
    rest: ` ${total === 1 ? "entry" : "entries"}, all level`,
  };
}

/**
 * Before the start every entry is level, with the VIPs among them: a dot for each entered, else for the
 * contest's maximum, else for each standings row, up to the producer's cut.
 */
function levelCrowd(model: LiveModel, rows: LiveStandingsRow[]): CrowdData {
  const { entered, max } = entryCount(model);
  const total = Math.max(
    model.vips.length,
    Math.min(entered ?? max ?? rows.length, STANDINGS_LIMIT),
  );
  return {
    entries: Array.from({ length: total }, (_, index) => ({
      key: index < model.vips.length ? model.vips[index].key : `entry-${index}`,
      score: null,
      vip: index < model.vips.length ? index : null,
    })),
    level: levelWords(entered, max),
    cashLine: null,
    cut: null,
    sides: null,
    anchors: [],
    hasVips: model.vips.length > 0,
  };
}

/**
 * Every standings entry once, with the VIPs the standings leave out added to them. A VIP's entry stands
 * at the score their panel states. Null when the feed has no standings to draw.
 */
export function buildCrowd(model: LiveModel): CrowdData | null {
  const rows =
    model.standings.availability === "available" ? model.standings.data : [];
  if (model.contest.state === "upcoming") {
    const data = levelCrowd(model, rows);
    return data.entries.length === 0 ? null : data;
  }
  const scored = rows.filter((row) => row.points !== null);
  if (scored.length === 0) return null;
  const { taken, found } = vipRows(model.vips, scored);
  const scores = model.vips.map((vip) => vipScore(model, vip));
  const entries: CrowdEntry[] = scored.map((row) => {
    const vip = taken.get(row.key);
    const score = vip === undefined ? null : scores[vip];
    return score === null
      ? { key: row.key, score: row.points, vip: null }
      : { key: row.key, score, vip: vip ?? null };
  });
  model.vips.forEach((vip, index) => {
    const score = scores[index];
    if (!found.has(index) && score !== null)
      entries.push({ key: vip.key, score, vip: index });
  });
  const cashLine = model.cashLine.points;
  const field = model.fieldSize;
  const cut =
    rows.length >= STANDINGS_LIMIT && field !== null && field > rows.length
      ? {
          floor: Math.min(...scored.map((row) => row.points as number)),
          shown: rows.length,
          field,
        }
      : null;
  return {
    entries,
    level: null,
    cashLine,
    cut,
    sides: sidesOf(model, entries, cut),
    anchors: cut ? anchorsOf(model, cut, scores) : [],
    hasVips: model.vips.length > 0,
  };
}

function sidesOf(
  { cashLine, fieldSize }: LiveModel,
  entries: CrowdEntry[],
  cut: CrowdData["cut"],
): CrowdData["sides"] {
  const line = cashLine.points;
  if (line === null) return null;
  const above = entries.filter((e) => (e.score ?? 0) >= line).length;
  if (!cut || fieldSize === null)
    return { above, below: entries.length - above };
  // Rows reaching below the line hold every cashing entry; otherwise the paid places stand for them.
  const paid = cut.floor < line ? above : cashLine.rank;
  return paid === null ? null : { above: paid, below: fieldSize - paid };
}

function anchorsOf(
  model: LiveModel,
  cut: NonNullable<CrowdData["cut"]>,
  scores: Array<number | null>,
): CrowdData["anchors"] {
  const { points, rank } = model.cashLine;
  const anchors = [{ score: cut.floor, rank: cut.shown }];
  if (points !== null && rank !== null)
    anchors.push({ score: points, rank: rank });
  model.vips.forEach((vip, index) => {
    const score = scores[index];
    if (score !== null && vip.rank !== null)
      anchors.push({ score, rank: vip.rank });
  });
  return anchors;
}

export interface Readout {
  score: number;
  /** "#72", "#1,101 to #1,412" or "#1,101 or lower". */
  rank: string;
  /** Entries within a point; null where the feed does not hold them. */
  near: number | null;
}

/** What `score` would rank. */
export function readout(data: CrowdData, score: number): Readout {
  const scores = data.entries.map((entry) => entry.score ?? 0);
  if (data.cut && score < data.cut.floor) {
    const above = data.anchors.filter((a) => a.score > score);
    const below = data.anchors.filter((a) => a.score <= score);
    const best = Math.max(...above.map((a) => a.rank)) + 1;
    const worst = below.length ? Math.min(...below.map((a) => a.rank)) : null;
    const range =
      worst === null
        ? `#${count(best)} or lower`
        : `#${count(best)} to #${count(Math.max(best, worst))}`;
    return { score, rank: range, near: null };
  }
  return {
    score,
    rank: `#${count(1 + scores.filter((s) => s > score).length)}`,
    near: scores.filter((s) => Math.abs(s - score) <= 1 + 1e-9).length,
  };
}

/** The crowd's selection: whose pile is lit. */
export interface CrowdSelection {
  /** The VIP's or Train's own id, to tell a switch from a refresh. */
  id: string;
  /** The index into `LiveModel.vips`; null on a Train. */
  vip: number | null;
  /** The score whose pile is lit; null lights nothing. */
  score: number | null;
  name: string;
  rank: number | null;
}

export function vipSelection(model: LiveModel, vip: LiveVip): CrowdSelection {
  return {
    id: vip.key,
    vip: model.vips.indexOf(vip),
    score: vipScore(model, vip),
    name: vip.name,
    rank: vip.rank,
  };
}

export function trainSelection(
  model: LiveModel,
  train: LiveTrain,
): CrowdSelection {
  const position = trainStanding(model, train);
  return {
    id: train.id,
    vip: null,
    score: position.kind === "not-started" ? null : train.points,
    name: `The ×${train.entries} train`,
    rank: train.rank,
  };
}

/** The note under a crowd the standings do not fill. */
export function cutNote({ cut, hasVips }: CrowdData): string | null {
  if (!cut) return null;
  const rest = count(cut.field - cut.shown);
  return `Dots show the top ${count(cut.shown)}. The feed leaves out the other ${rest}${hasVips ? ", except your VIPs" : ""}.`;
}

/** The crowd as words, for those who cannot see it. */
export function describeCrowd(
  data: CrowdData,
  selection: CrowdSelection,
): string {
  if (data.level) {
    const { lead, figure, rest } = data.level;
    return `${lead}${figure}${rest}.`;
  }
  const { cashLine, sides, entries } = data;
  const parts: string[] = [];
  if (cashLine === null) {
    const scores = entries.map((entry) => entry.score ?? 0);
    parts.push(
      `${count(entries.length)} entries from ${Math.min(...scores).toFixed(2)} to ${Math.max(...scores).toFixed(2)} points, no cash line.`,
    );
  } else {
    const line = `the cash line at ${cashLine.toFixed(2)} points`;
    parts.push(
      sides
        ? `${count(sides.above)} entries at or above ${line}, ${count(sides.below)} below.`
        : `Entries around ${line}.`,
    );
  }
  const { score, name, rank } = selection;
  if (score !== null) {
    const margin = cashLine === null ? null : cents(score - cashLine);
    const level = entries.filter(
      (e) => e.score !== null && cents(e.score) === cents(score),
    ).length;
    parts.push(
      [
        `${name}: ${score.toFixed(2)} points`,
        margin === null
          ? null
          : margin === 0
            ? "on the line"
            : `${signedMargin(margin)} to the line`,
        rank === null ? null : `rank #${count(rank)}`,
        `${count(level)} ${level === 1 ? "entry" : "entries"} on that score.`,
      ]
        .filter(Boolean)
        .join(", "),
    );
  }
  const note = cutNote(data);
  if (note) parts.push(note);
  return parts.join(" ");
}
