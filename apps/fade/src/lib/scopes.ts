import type { Rgb, ScopeKind } from "@shikanime-studio/images";
import {
  chromaAt,
  GrayCell,
  hueRgb,
  measureColor,
  ScopeSize,
} from "@shikanime-studio/images";

/** What the scopes show, as data and as pixels. Nothing here draws. */

export const ScopeIds = [
  "histogram",
  "waveform",
  "parade",
  "vectorscope",
] as const;
export type ScopeId = (typeof ScopeIds)[number];

export const ScopeLabels: Readonly<Record<ScopeId, string>> = {
  histogram: "Levels",
  waveform: "Waveform",
  parade: "Parade",
  vectorscope: "Vectorscope",
};

export const ScopeHints: Readonly<Record<ScopeId, string>> = {
  histogram: "Levels: how often each one occurs",
  waveform: "Waveform: levels from left to right in the photo",
  parade: "Parade: red, green and blue beside each other",
  vectorscope: "Vectorscope: hues, further out the stronger",
};

export const initialScopes: readonly ScopeId[] = ["histogram", "vectorscope"];

/** The ones that this Fade has, in the order of the list. */
export const knownScopes = (ids: readonly string[]): readonly ScopeId[] =>
  ScopeIds.filter((id) => ids.includes(id));

/** What the engine has to count for these. */
export const kindsFor = (shown: readonly ScopeId[]): readonly ScopeKind[] => [
  ...(shown.includes("waveform") || shown.includes("parade")
    ? (["waveform"] as const)
    : []),
  ...(shown.includes("vectorscope") ? (["vectorscope"] as const) : []),
];

/** Shows or hides one of them, in the order of the list. */
export const toggleScope = (
  shown: readonly ScopeId[],
  id: ScopeId,
): readonly ScopeId[] =>
  ScopeIds.filter((other) => shown.includes(other) !== (other === id));

/** Where a color is on the vectorscope, from 0 to 1 and from the top left. */
export function placeOnVectorscope(color: Rgb): { x: number; y: number } {
  const { x, y } = chromaAt(color);
  return { x: 0.5 + x, y: 0.5 - y };
}

/** A color in words of the tools: hue in degrees, the others from 0 to 100. */
export function describeColor(color: Rgb) {
  const { hue, chroma, brightness } = measureColor(color);
  return {
    hue: Math.round(hue * 360) % 360,
    saturation: Math.round(chroma * 100),
    brightness: Math.round(brightness * 100),
  };
}

/** The six colors of a test chart, at the strength where scopes mark them. */
export const Targets = (["R", "Y", "G", "C", "B", "M"] as const).map(
  (label, sixth) => {
    const [r, g, b] = hueRgb(sixth / 6);
    return { label, ...placeOnVectorscope([r * 0.75, g * 0.75, b * 0.75]) };
  },
);

/** Where skin of any tone lies: 123 degrees from blue, towards red. */
const skin = (123 * Math.PI) / 180;
export const SkinTone = {
  x: 0.5 + Math.cos(skin) * 0.5,
  y: 0.5 - Math.sin(skin) * 0.5,
};

const Cells = ScopeSize * ScopeSize;

/** The place in the cells of what is drawn there, whose rows go down. */
const cellAt = (x: number, y: number) => (ScopeSize - 1 - y) * ScopeSize + x;

/** All channels over each other: where they agree, it is white. */
export function waveformPixels(waveform: Uint8Array) {
  const pixels = new Uint8ClampedArray(Cells * 4);
  for (let y = 0; y < ScopeSize; y++) {
    for (let x = 0; x < ScopeSize; x++) {
      const cell = cellAt(x, y);
      const at = (y * ScopeSize + x) * 4;
      pixels[at] = waveform[cell]!;
      pixels[at + 1] = waveform[Cells + cell]!;
      pixels[at + 2] = waveform[Cells * 2 + cell]!;
      pixels[at + 3] = 255;
    }
  }
  return pixels;
}

/** Light enough to be told apart on black, blue most of all. */
const Tints: readonly Rgb[] = [
  [1, 0.3, 0.3],
  [0.3, 1, 0.45],
  [0.4, 0.6, 1],
];

/** The channels beside each other, so three times as wide. */
export function paradePixels(waveform: Uint8Array) {
  const pixels = new Uint8ClampedArray(Cells * 3 * 4);
  Tints.forEach((tint, channel) => {
    for (let y = 0; y < ScopeSize; y++) {
      for (let x = 0; x < ScopeSize; x++) {
        const light = waveform[Cells * channel + cellAt(x, y)]!;
        const at = (y * ScopeSize * 3 + channel * ScopeSize + x) * 4;
        tint.forEach((share, i) => (pixels[at + i] = light * share));
        pixels[at + 3] = 255;
      }
    }
  });
  return pixels;
}

/** The hue of each cell, light enough to be seen on black. */
const vectorColors = (() => {
  const colors = new Float32Array(Cells * 3);
  for (let y = 0; y < ScopeSize; y++) {
    for (let x = 0; x < ScopeSize; x++) {
      const blue = ((x - GrayCell) / GrayCell / 2) * 1.8556;
      const red = ((ScopeSize - 1 - y - GrayCell) / GrayCell / 2) * 1.5748;
      const green = -(0.2126 * red + 0.0722 * blue) / 0.7152;
      const least = Math.min(red, green, blue);
      const most = Math.max(red, green, blue) - least;
      [red, green, blue].forEach((value, i) => {
        const share = most > 0.02 ? (value - least) / most : 1;
        colors[(y * ScopeSize + x) * 3 + i] = 0.35 + 0.65 * share;
      });
    }
  }
  return colors;
})();

export function vectorscopePixels(vectorscope: Uint8Array) {
  const pixels = new Uint8ClampedArray(Cells * 4);
  for (let y = 0; y < ScopeSize; y++) {
    for (let x = 0; x < ScopeSize; x++) {
      const light = vectorscope[cellAt(x, y)]!;
      const place = y * ScopeSize + x;
      for (let i = 0; i < 3; i++) {
        pixels[place * 4 + i] = light * vectorColors[place * 3 + i]!;
      }
      pixels[place * 4 + 3] = 255;
    }
  }
  return pixels;
}
