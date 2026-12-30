import { THEME } from "./theme";

// The few canvas moves the replay GIF's frames are made of. Only the calls in `CardContext`, so
// any canvas will do: a browser's, a Node library's or a recording fake.

export type CardContext = Pick<
  CanvasRenderingContext2D,
  | "arc"
  | "beginPath"
  | "clip"
  | "closePath"
  | "fill"
  | "fillStyle"
  | "fillText"
  | "font"
  | "getImageData"
  | "globalAlpha"
  | "lineCap"
  | "lineJoin"
  | "lineTo"
  | "lineWidth"
  | "measureText"
  | "moveTo"
  | "rect"
  | "restore"
  | "roundRect"
  | "save"
  | "scale"
  | "stroke"
  | "strokeStyle"
  | "strokeText"
  | "textAlign"
  | "textBaseline"
  | "translate"
>;

export type Point = readonly [x: number, y: number];

export interface TextStyle {
  size: number;
  weight?: number;
  color?: string;
  align?: CanvasTextAlign;
  /** Longer text ends in an ellipsis. */
  max?: number;
  /** A colour to outline it in, so it reads over lines. */
  halo?: string;
}

export function canvasPen(context: CardContext, fontFamily: string) {
  const { foreground } = THEME;
  const font = ({ size, weight = 400 }: Pick<TextStyle, "size" | "weight">) => {
    context.font = `${weight} ${size}px ${fontFamily}`;
  };
  const width = (text: string, style: TextStyle) => {
    font(style);
    return context.measureText(text).width;
  };
  const fit = (text: string, style: TextStyle) => {
    if (!style.max || width(text, style) <= style.max) return text;
    let cut = text;
    while (cut && width(`${cut}…`, style) > style.max) cut = cut.slice(0, -1);
    return `${cut.trimEnd()}…`;
  };
  /** Runs a drawing with the alpha and any state it changes put back after. */
  const within = (draw: () => void, alpha = 1) => {
    context.save();
    context.globalAlpha *= alpha;
    draw();
    context.restore();
  };
  return {
    width,
    fit,
    /** Returns the width drawn. */
    text(text: string, x: number, y: number, style: TextStyle): number {
      const shown = fit(text, style);
      within(() => {
        font(style);
        context.textAlign = style.align ?? "left";
        context.textBaseline = "alphabetic";
        if (style.halo) {
          context.lineWidth = 4;
          context.strokeStyle = style.halo;
          context.strokeText(shown, x, y);
        }
        context.fillStyle = style.color ?? foreground;
        context.fillText(shown, x, y);
      });
      return width(shown, style);
    },
    box(
      x: number,
      y: number,
      w: number,
      h: number,
      radius: number,
      color: string,
      alpha = 1,
    ) {
      within(() => {
        context.fillStyle = color;
        context.beginPath();
        context.roundRect(x, y, w, h, radius);
        context.fill();
      }, alpha);
    },
    dot(x: number, y: number, radius: number, color: string, ring?: string) {
      within(() => {
        context.fillStyle = color;
        context.beginPath();
        context.arc(x, y, radius, 0, Math.PI * 2);
        context.fill();
        if (!ring) return;
        context.lineWidth = 2;
        context.strokeStyle = ring;
        context.stroke();
      });
    },
    rule(
      x1: number,
      y1: number,
      x2: number,
      y2: number,
      color: string,
      w: number,
      alpha = 1,
    ) {
      within(() => {
        context.strokeStyle = color;
        context.lineWidth = w;
        context.beginPath();
        context.moveTo(x1, y1);
        context.lineTo(x2, y2);
        context.stroke();
      }, alpha);
    },
    /** Each run is an unbroken stretch of one line. */
    line(runs: Point[][], color: string, w: number, alpha = 1) {
      within(() => {
        context.lineJoin = "round";
        context.lineCap = "round";
        context.strokeStyle = color;
        context.lineWidth = w;
        context.beginPath();
        for (const run of runs)
          run.forEach(([x, y], index) =>
            index === 0 ? context.moveTo(x, y) : context.lineTo(x, y),
          );
        context.stroke();
      }, alpha);
    },
    /** The runs, each closed to the height `base`. */
    area(runs: Point[][], base: number, color: string, alpha = 1) {
      within(() => {
        context.fillStyle = color;
        context.beginPath();
        for (const run of runs) {
          context.moveTo(run[0]?.[0] ?? 0, base);
          for (const [x, y] of run) context.lineTo(x, y);
          context.lineTo(run.at(-1)?.[0] ?? 0, base);
          context.closePath();
        }
        context.fill();
      }, alpha);
    },
    clip(x: number, y: number, w: number, h: number, draw: () => void) {
      within(() => {
        context.beginPath();
        context.rect(x, y, w, h);
        context.clip();
        draw();
      });
    },
    at(x: number, y: number, draw: () => void) {
      within(() => {
        context.translate(x, y);
        draw();
      });
    },
  };
}

export type Pen = ReturnType<typeof canvasPen>;

/** Every name, "&"-joined over as few lines as they fit; a name alone on a line is never split. */
export function wrapNames(
  names: string[],
  width: (text: string) => number,
  max: number,
): string[] {
  const lines: string[] = [];
  names.forEach((name, index) => {
    const piece = index < names.length - 1 ? `${name} &` : name;
    const last = lines.at(-1);
    if (last !== undefined && width(`${last} ${piece}`) <= max)
      lines[lines.length - 1] = `${last} ${piece}`;
    else lines.push(piece);
  });
  return lines;
}
