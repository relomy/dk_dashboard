import { DASH, formatPoints } from "../format";
import { marginWord, toneOf, type Tone } from "../panel";
import type { Replay } from "../replay";
import { replayChart } from "../replayChart";
import { marginAt, replayPanel, stepTime, turningText } from "../replayView";
import { wrapNames, type Pen, type Point, type TextStyle } from "./pen";
import {
  groupHead,
  lineRuns,
  rankedGroups,
  soleLeader,
  type GifPlan,
  type GifShot,
} from "./plan";
import { THEME, type Theme } from "./theme";

// One frame of the replay GIF, drawn on a canvas at phone size from the page's own figures.

export const CARD_WIDTH = 360;
const MIN_HEIGHT = 480;
const PAD = 14;
const CHART_MIN = 150;
/** Start times, the caption and the rows' heading, under the chart. */
const BELOW_CHART = 64;
const NAMES_WIDTH = 188;
const NAME_SIZE = 14;
const LINE_HEIGHT = 17;
const ROW_PAD = 6;
/** Room for this many rows at a comfortable height; a longer list packs them tighter. */
const ROOMY_ROWS = 6;
const RANK_RIGHT = 262;
/** Kept clear of lines, right of the chart, for the cash line's name. */
const LABEL_GUTTER = 34;
const CAPTION_LINE = 16;
const DETAIL = { size: 12.5, weight: 400 };
/** The margin the chart reaches at least, so early noise doesn't fill it. */
const MIN_REACH = 8;
/** Room left above the widest margin so far, for the scale to ease into. */
const HEADROOM = 1.1;
const EDGE = 8;

const toneColor = (theme: Theme, tone: Tone) =>
  ({
    cashing: theme.cashing,
    "not-cashing": theme.miss,
    level: theme.cashLine,
    neutral: theme.muted,
  })[tone];

const marginTone = (margin: number | null): Tone =>
  toneOf(margin === null ? { kind: "no-score" } : { kind: "margin", margin });

/** A featured turning point's words, and whether the detail needs a line of its own. */
function spoken(replay: Replay, plan: GifPlan, pen: Pen, step: number | null) {
  const vip = plan.featured === null ? undefined : replay.vips[plan.featured];
  const point = vip?.turningPoints.find((found) => found.step === step);
  if (!point) return null;
  const { title, detail } = turningText(replay, point);
  const used = pen.width(title, { size: 14, weight: 700 });
  const wraps =
    detail !== null &&
    used + 8 + pen.width(detail, DETAIL) > CARD_WIDTH - PAD * 2;
  return { title, detail, wraps };
}

/** What every frame shares: the plan, the sizes and the rows' text. */
function layout(replay: Replay, plan: GifPlan, pen: Pen) {
  const names = (group: number[]) =>
    wrapNames(
      group.map((index) => replay.vips[index]?.name ?? ""),
      (text) => pen.width(text, { size: NAME_SIZE, weight: 700 }),
      NAMES_WIDTH,
    );
  const rows = Math.max(...plan.groups.map((groups) => groups.length));
  const pad = rows > ROOMY_ROWS ? ROW_PAD / 2 : ROW_PAD + 2;
  const rowsHeight = Math.max(
    ...plan.groups.map((groups) =>
      groups.reduce(
        (sum, group) => sum + names(group).length * LINE_HEIGHT + pad * 2,
        0,
      ),
    ),
  );
  const chartTop = plan.featured === null ? 90 : 146;
  const wraps = plan.holds.some(
    (step) => spoken(replay, plan, pen, step)?.wraps,
  );
  const belowChart = BELOW_CHART + (wraps ? CAPTION_LINE : 0);
  const height = Math.max(
    MIN_HEIGHT,
    Math.ceil(chartTop + CHART_MIN + belowChart + rowsHeight + PAD / 2),
  );
  return {
    names,
    pad,
    height,
    rowsTop: height - PAD / 2 - rowsHeight,
    chartTop,
    belowChart,
  };
}

type Layout = ReturnType<typeof layout>;

interface Scene {
  replay: Replay;
  plan: GifPlan;
  pen: Pen;
  theme: Theme;
  /** A VIP's line colour. */
  color: (vip: number) => string;
  size: Layout;
  timeZone: string;
}

function header({ replay, pen, theme, timeZone }: Scene) {
  pen.text(replay.contestName, PAD, 24, {
    size: 15,
    weight: 600,
    max: CARD_WIDTH - PAD * 2,
  });
  const day = new Date(replay.startTime ?? replay.steps[0]?.at ?? "");
  const zone = new Intl.DateTimeFormat("en-US", {
    timeZoneName: "short",
    timeZone,
  })
    .formatToParts(day)
    .find(({ type }) => type === "timeZoneName")?.value;
  const { paidPlaces, entryCount } = replay;
  const of =
    entryCount === null ? "" : ` of ${entryCount.toLocaleString("en-US")}`;
  pen.text(
    [
      day.toLocaleDateString("en-US", {
        weekday: "short",
        month: "short",
        day: "numeric",
        timeZone,
      }),
      paidPlaces === null ? null : `top ${paidPlaces}${of} paid`,
      zone ? `times ${zone}` : null,
    ]
      .filter(Boolean)
      .join(" · "),
    PAD,
    43,
    { size: 13, color: theme.muted, max: CARD_WIDTH - PAD * 2 },
  );
}

const timeWord = ({ replay, timeZone }: Scene, shot: GifShot) =>
  shot.final ? "FINAL" : stepTime(replay, shot.step, timeZone);

/** The featured VIP's tinted panel, in the page's words. */
function panel(scene: Scene, shot: GifShot, featured: number) {
  const { replay, pen, theme } = scene;
  const vip = replay.vips[featured];
  if (!vip) return;
  const view = replayPanel(replay, vip, shot.step);
  const tone = toneColor(theme, view.mood);
  const right = CARD_WIDTH - PAD - 4;
  pen.box(
    8,
    54,
    CARD_WIDTH - 16,
    84,
    10,
    view.mood === "neutral" ? theme.raised : tone,
    view.mood === "neutral" ? 1 : 0.14,
  );
  pen.dot(PAD + 9, 72, 4.5, tone);
  pen.text(vip.name, PAD + 19, 77, { size: 15, weight: 600, max: 180 });
  pen.text(view.headline, PAD + 4, 112, {
    size: 34,
    weight: 700,
    color: tone,
    max: 200,
  });
  pen.text(view.sub ?? "", PAD + 4, 130, {
    size: 12.5,
    color: theme.muted,
    max: 200,
  });
  pen.text(timeWord(scene, shot), right, 77, {
    size: 15,
    weight: shot.final ? 700 : 600,
    align: "right",
  });
  if (view.aside) {
    const score = view.points === null ? DASH : formatPoints(view.points);
    pen.text(view.aside.strong ?? score, right, 112, {
      size: 28,
      weight: 700,
      align: "right",
    });
    pen.text(view.aside.rest, right, 130, {
      size: 12.5,
      color: theme.muted,
      align: "right",
    });
  }
}

function raceHeading(scene: Scene, shot: GifShot) {
  const { pen, theme } = scene;
  pen.text(timeWord(scene, shot), PAD, 72, { size: 22, weight: 700 });
  pen.text("margin vs cash line", CARD_WIDTH - PAD, 71, {
    size: 12.5,
    color: theme.muted,
    align: "right",
  });
}

/** The chart, worked out once per GIF: its geometry and each VIP's line. */
function chartFor(scene: Scene) {
  const { replay, plan, size, timeZone } = scene;
  const height = size.rowsTop - size.belowChart - size.chartTop;
  const width = CARD_WIDTH - PAD * 2 - LABEL_GUTTER;
  const chart = replayChart(replay, width, height, { timeZone });
  return {
    chart,
    width,
    height,
    runs: replay.vips.map((_, vip) => lineRuns(replay, plan, vip)),
    /** The widest margin, either side of the line, up to each step. */
    reach: replay.steps.reduce<number[]>((found, _, step) => {
      const here = chart.lines.map(({ margins }) =>
        Math.abs(margins[step] ?? 0),
      );
      found.push(Math.max(found.at(-1) ?? MIN_REACH, ...here));
      return found;
    }, []),
    mine: plan.featured === null ? undefined : chart.lines[plan.featured],
  };
}

type Drawing = ReturnType<typeof chartFor>;

/** The chart's height for a margin, the cash line held in the middle. */
function scaleFor(height: number, reach: number) {
  const zero = height / 2;
  return {
    zero,
    y: (margin: number) => zero - (margin / reach) * (zero - EDGE),
  };
}

type Scale = ReturnType<typeof scaleFor>;

/** Every line as far as `step`; nothing after it is drawn. */
function lines(scene: Scene, drawing: Drawing, scale: Scale, step: number) {
  const { plan, pen, theme, color: colorOf } = scene;
  const { chart, width, height } = drawing;
  const runs = drawing.runs.map((found, vip) =>
    found.map((run) =>
      run
        .filter((at) => at <= step)
        .map((at): Point => {
          const margin = chart.lines[vip]?.margins[at] ?? 0;
          return [chart.xs[at] ?? 0, scale.y(margin)];
        }),
    ),
  );
  const featured = plan.featured;
  runs.forEach((line, vip) => {
    if (vip === featured) return;
    pen.line(
      line,
      colorOf(vip),
      featured === null ? 2.5 : 2,
      featured === null ? 1 : 0.85,
    );
  });
  if (featured === null) return;
  const own = (runs[featured] ?? []).filter((run) => run.length > 0);
  for (const [top, tall, color] of [
    [-8, scale.zero + 8, theme.cashing],
    [scale.zero, height - scale.zero + 8, theme.miss],
  ] as const) {
    pen.clip(-4, top, width + 8, tall, () => {
      pen.area(own, scale.zero, color, 0.2);
      pen.line(own, color, 3.5);
    });
  }
}

/** Before anything has happened: only what was known at the start. */
function empty(scene: Scene, width: number, scale: Scale) {
  const { replay, pen, theme, timeZone } = scene;
  const range = `${stepTime(replay, 0, timeZone)} to ${stepTime(replay, replay.steps.length - 1, timeZone)}`;
  const style = { size: 17, weight: 700 } as const;
  const wide = pen.width(range, style) + 24;
  const middle = scale.zero / 2;
  // A backing, so the start times' rules stop short of the words.
  pen.box((width - wide) / 2, middle - 14, wide, 30, 6, theme.background);
  pen.text(range, width / 2, middle + 7, {
    ...style,
    color: theme.muted,
    align: "center",
  });
}

function plot(scene: Scene, drawing: Drawing, shot: GifShot, scale: Scale) {
  const { replay, plan, pen, theme, size } = scene;
  const { chart, width, height, mine } = drawing;
  pen.at(PAD, size.chartTop, () => {
    for (const { x, label } of chart.starts) {
      pen.rule(x, 0, x, height, theme.border, 1);
      pen.text(label, x === 0 ? 0 : x + 4, height + 14, {
        size: 11.5,
        color: theme.muted,
      });
    }
    const edge = width + LABEL_GUTTER;
    pen.rule(0, scale.zero, edge, scale.zero, theme.cashLine, 1.5);
    const cursor = chart.xs[shot.step] ?? 0;
    if (!shot.opening) lines(scene, drawing, scale, shot.step);
    for (const [word, below] of [
      ["cash", -5],
      ["line", 13],
    ] as const) {
      pen.text(word, edge, scale.zero + below, {
        size: 11.5,
        weight: 600,
        color: theme.cashLine,
        align: "right",
      });
    }
    if (shot.opening) {
      empty(scene, width, scale);
      return;
    }
    if (mine) {
      for (const hold of plan.holds) {
        const margin = mine.margins[hold];
        if (!shot.opening && hold <= shot.step && margin != null)
          pen.dot(
            chart.xs[hold] ?? 0,
            scale.y(margin),
            4,
            theme.background,
            theme.foreground,
          );
      }
    }
    if (!shot.final)
      pen.rule(cursor, 0, cursor, height, theme.foreground, 1, 0.5);
    for (const group of plan.groups[shot.step] ?? []) {
      const vip = groupHead(group, plan.featured);
      const margin =
        replay.vips[vip] && marginAt(replay, replay.vips[vip], shot.step);
      if (margin == null) continue;
      if (vip === plan.featured)
        pen.dot(
          cursor,
          scale.y(margin),
          6,
          toneColor(theme, marginTone(margin)),
          theme.foreground,
        );
      else
        pen.dot(
          cursor,
          scale.y(margin),
          4.5,
          scene.color(vip),
          theme.background,
        );
    }
  });
}

/** What is happening now, under the chart. */
function caption(scene: Scene, shot: GifShot) {
  const { replay, plan, pen, theme, size } = scene;
  const y = size.rowsTop - 28 - (size.belowChart - BELOW_CHART);
  const max = CARD_WIDTH - PAD * 2;
  const say = (text: string, style: Partial<TextStyle> = {}, line = 0) =>
    pen.text(text, PAD, y + line * CAPTION_LINE, {
      size: 14,
      weight: 700,
      max,
      ...style,
    });
  if (shot.opening) return;
  if (plan.featured === null) {
    if (shot.caption === null && !shot.final) return;
    const step = shot.caption ?? shot.step;
    const groups = plan.groups[step] ?? [];
    const first = soleLeader(replay, groups, step);
    // With one lineup there is nobody to lead.
    if (!first || groups.length < 2) return;
    const who = first.map((index) => replay.vips[index]?.name).join(" & ");
    const one = first.length === 1;
    const verb = shot.final
      ? `${one ? "finishes" : "finish"} top of the VIPs`
      : `${one ? "leads" : "lead"} the VIPs`;
    const room = max - pen.width(` ${verb}`, { size: 14, weight: 700 });
    say(`${pen.fit(who, { size: 14, weight: 700, max: room })} ${verb}`, {
      color: scene.color(first[0] ?? 0),
    });
    return;
  }
  const vip = replay.vips[plan.featured];
  if (shot.final && vip) {
    const { status, mood } = replayPanel(replay, vip, shot.step);
    say(status ?? "", { color: toneColor(theme, mood) });
    return;
  }
  const words = spoken(replay, plan, pen, shot.caption);
  if (!words) return;
  const used = say(words.title);
  if (!words.detail) return;
  const style = { ...DETAIL, color: theme.muted };
  if (words.wraps) say(words.detail, style, 1);
  else pen.text(words.detail, PAD + used + 8, y, style);
}

/** The ranks, one row for each distinct lineup, sliding as they change places. */
function ranks(scene: Scene, shot: GifShot, shown: number[], settle: boolean) {
  const { replay, plan, pen, theme, size } = scene;
  const top = size.rowsTop;
  const head = { size: 10.5, weight: 600, color: theme.muted } as const;
  pen.text("VIPs", PAD, top - 6, head);
  pen.text("RANK", RANK_RIGHT, top - 6, { ...head, align: "right" });
  pen.text("VS CASH", CARD_WIDTH - PAD, top - 6, { ...head, align: "right" });

  let y = top;
  const rows = rankedGroups(
    replay,
    plan.groups[shot.step] ?? [],
    shot.step,
    plan.featured,
  ).map((group) => {
    const names = size.names(group);
    const height = names.length * LINE_HEIGHT + size.pad * 2;
    const row = { group, names, height, target: y };
    y += height;
    return row;
  });
  for (const row of rows) {
    for (const vip of row.group) {
      const from = shown[vip] ?? row.target;
      shown[vip] =
        settle || Math.abs(row.target - from) < 2
          ? row.target
          : (from + row.target) / 2;
    }
  }
  const featured = (group: number[]) =>
    plan.featured !== null && group.includes(plan.featured);
  // The featured row last, so it stays on top while rows cross.
  for (const { group, names, height } of [...rows].sort(
    (a, b) => Number(featured(a.group)) - Number(featured(b.group)),
  )) {
    const vip = groupHead(group, plan.featured);
    const at = shown[vip] ?? top;
    const mine = featured(group);
    const margin = replay.vips[vip]
      ? marginAt(replay, replay.vips[vip], shot.step)
      : null;
    const rank = replay.vips[vip]?.rank[shot.step] ?? null;
    const weight = mine ? 700 : 500;
    const base = at + size.pad + 13;
    if (mine) pen.box(8, at + 1, CARD_WIDTH - 16, height - 2, 6, theme.raised);
    pen.dot(
      PAD + 5,
      at + size.pad + 8,
      5,
      mine ? toneColor(theme, marginTone(margin)) : scene.color(vip),
    );
    names.forEach((line, index) =>
      pen.text(line, PAD + 16, base + index * LINE_HEIGHT, {
        size: NAME_SIZE,
        weight,
      }),
    );
    pen.text(
      rank === null ? DASH : `#${rank.toLocaleString("en-US")}`,
      RANK_RIGHT,
      base,
      { size: NAME_SIZE, weight, align: "right" },
    );
    const unscored = replay.vips[vip]?.points[shot.step] == null;
    pen.text(
      margin === null ? (unscored ? "No score" : DASH) : marginWord(margin),
      CARD_WIDTH - PAD,
      base,
      {
        size: NAME_SIZE,
        weight: 600,
        color: toneColor(theme, marginTone(margin)),
        align: "right",
      },
    );
  }
}

/** Colours in the order the lines first appear, so the first few are the most distinct. */
function lineColors({ groups, featured }: GifPlan) {
  const order = [
    ...new Set(
      groups.flatMap((found) =>
        found.map((group) => groupHead(group, featured)),
      ),
    ),
  ].filter((vip) => vip !== featured);
  return (vip: number) => THEME.line(Math.max(0, order.indexOf(vip)));
}

/** The GIF's frames for one replay, sized before there is a canvas to draw them on. */
export function replayCard(
  replay: Replay,
  plan: GifPlan,
  timeZone: string,
  measure: Pen,
) {
  const size = layout(replay, plan, measure);
  return {
    width: CARD_WIDTH,
    height: size.height,
    /** Draw shots in order on the pen given: the rank rows slide from frame to frame. */
    painter(pen: Pen) {
      const color = lineColors(plan);
      const scene = {
        replay,
        plan,
        pen,
        theme: THEME,
        color,
        size,
        timeZone,
      };
      const drawing = chartFor(scene);
      const shown: number[] = [];
      let reach = 0;
      /** `settle` puts the rank rows straight where they belong. */
      return (shot: GifShot, settle = false) => {
        pen.box(0, 0, CARD_WIDTH, size.height, 0, THEME.background);
        header(scene);
        if (plan.featured === null) raceHeading(scene, shot);
        else panel(scene, shot, plan.featured);
        const need = drawing.reach[shot.step] ?? MIN_REACH;
        const aim = need * HEADROOM;
        // Eases out as margins grow, and never so slowly that a point leaves the chart.
        reach = settle || aim < reach ? aim : Math.max(need, (reach + aim) / 2);
        plot(scene, drawing, shot, scaleFor(drawing.height, reach));
        caption(scene, shot);
        ranks(scene, shot, shown, settle);
      };
    },
  };
}
