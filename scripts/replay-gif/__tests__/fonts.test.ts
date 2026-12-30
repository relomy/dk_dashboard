// The canvas library has to fall back across the files of one family name, or a subset goes unused.
import { join } from "node:path";
import { createCanvas, GlobalFonts } from "@napi-rs/canvas";
import { expect, it } from "vitest";
import { ROOT } from "../lib/build";
import { FONT_FILES } from "../lib/fonts";

const SAMPLES = ["Hamburg", "ŁśžĞő", "Привет", "ѢѲѴҔ", "ẠảấẦẩ"];

function drawn(family: string, text: string) {
  const context = createCanvas(240, 40).getContext("2d");
  context.font = `700 24px ${family}`;
  context.fillText(text, 2, 30);
  return context.getImageData(0, 0, 240, 40).data.join();
}

it("draws each script from its own file under the one family name", () => {
  const paths = FONT_FILES.map((file) =>
    join(ROOT, "node_modules/@fontsource-variable/geist/files", file),
  );
  for (const [index, path] of paths.entries()) {
    GlobalFonts.registerFromPath(path, "Together");
    GlobalFonts.registerFromPath(path, `Alone${index}`);
  }
  // `SAMPLES` is in the files' order.
  SAMPLES.forEach((text, file) => {
    const together = drawn("Together", text);
    expect(together).toBe(drawn(`Alone${file}`, text));
    expect(together).not.toBe(drawn("NoSuchFont", text));
  });
});
