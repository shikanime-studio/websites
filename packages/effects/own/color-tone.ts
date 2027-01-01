import type { d } from "fade";
import { Color, PhotoEffect, Slider, std } from "fade";

const share = { default: 0, min: 0, max: 1, step: 0.01 } as const;

/** Wheels that are there from the start, and the tone that each is about. */
const Usual = [
  { id: "shadows", label: "Shadows", at: 0 },
  { id: "midtones", label: "Midtones", at: 0.5 },
  { id: "highlights", label: "Highlights", at: 1 },
] as const;

/** Those that people add: below 0, one is not there. */
const Added = [
  { id: "tone1", label: "Tone 1", at: -1 },
  { id: "tone2", label: "Tone 2", at: -1 },
  { id: "tone3", label: "Tone 3", at: -1 },
  { id: "tone4", label: "Tone 4", at: -1 },
] as const;

type Id = (typeof Usual | typeof Added)[number]["id"];

interface Zone<Of extends Id> {
  readonly id: Of;
  readonly label: string;
  readonly at: number;
}

const wheelOf = <const Of extends Id>({ id, label }: Zone<Of>) => ({
  ...({ kind: "wheel", label } as const),
  hue: `${id}Hue` as const,
  amount: `${id}Amount` as const,
  place: `${id}At` as const,
});

const hueOf = (label: string) =>
  Slider.make({ label: `${label} hue`, ...share, track: Slider.hues(0, 1) });
const amountOf = (label: string, hue: string) =>
  Slider.make({ label: `${label} amount`, ...share, track: { hueOf: hue } });
const placeOf = ({ label, at }: Zone<Id>) =>
  Slider.make({
    label: `${label}, at, or -1 without it`,
    ...{ default: at, min: -1, max: 1, step: 0.01 },
  });

/** A hue pushed into a range, without changing how bright it is. */
const cast = (turns: number, strength: number): d.v3f => {
  "use gpu";
  return Color.tint(turns).mul(strength * 0.3);
};

/** 1 for one that is there. */
const isThere = (at: number): number => {
  "use gpu";
  return std.step(0, at);
};

/** All of it up to its tone, and less and less to white. */
const fromBelow = (tone: number, at: number): number => {
  "use gpu";
  const left = std.saturate((1 - tone) / std.max(1 - at, 0.01));
  return left * left * isThere(at);
};

/** The same from above, and less and less to black. */
const fromAbove = (tone: number, at: number): number => {
  "use gpu";
  const left = std.saturate(tone / std.max(at, 0.01));
  return left * left * isThere(at);
};

/** Half of it at its tone, and none at black and white. */
const around = (tone: number, at: number): number => {
  "use gpu";
  const up = tone / std.max(at, 0.01);
  const down = (1 - tone) / std.max(1 - at, 0.01);
  const half = std.saturate(std.min(up, down)) / 2;
  return 2 * half * (1 - half) * isThere(at);
};

/** All of it at its tone, and none a quarter of the range away. */
const near = (tone: number, at: number): number => {
  "use gpu";
  return (1 - std.smoothstep(0, 0.25, std.abs(tone - at))) * isThere(at);
};

/** Color grading by range, like the wheels of a video grading tool. */
export default PhotoEffect.makeColor({
  id: "colorTone",
  label: "Color tone",
  icon: "eclipse",
  apart: true,
  workspace: "color",
  controls: [
    ...Usual.map((zone) => wheelOf(zone)),
    ...Added.map((zone) => wheelOf(zone)),
  ],
  sliders: {
    shadowsHue: hueOf("Shadows"),
    shadowsAmount: amountOf("Shadows", "shadowsHue"),
    shadowsAt: placeOf(Usual[0]),
    midtonesHue: hueOf("Midtones"),
    midtonesAmount: amountOf("Midtones", "midtonesHue"),
    midtonesAt: placeOf(Usual[1]),
    highlightsHue: hueOf("Highlights"),
    highlightsAmount: amountOf("Highlights", "highlightsHue"),
    highlightsAt: placeOf(Usual[2]),
    tone1Hue: hueOf("Tone 1"),
    tone1Amount: amountOf("Tone 1", "tone1Hue"),
    tone1At: placeOf(Added[0]),
    tone2Hue: hueOf("Tone 2"),
    tone2Amount: amountOf("Tone 2", "tone2Hue"),
    tone2At: placeOf(Added[1]),
    tone3Hue: hueOf("Tone 3"),
    tone3Amount: amountOf("Tone 3", "tone3Hue"),
    tone3At: placeOf(Added[2]),
    tone4Hue: hueOf("Tone 4"),
    tone4Amount: amountOf("Tone 4", "tone4Hue"),
    tone4At: placeOf(Added[3]),
  },
  color:
    ({ sliders: by, brightness }) =>
    (color) => {
      "use gpu";
      const tone = std.saturate(brightness(color));
      const shadows = by.shadowsAmount * fromBelow(tone, by.shadowsAt);
      const midtones = by.midtonesAmount * around(tone, by.midtonesAt);
      const highlights = by.highlightsAmount * fromAbove(tone, by.highlightsAt);
      return color
        .add(cast(by.shadowsHue, shadows))
        .add(cast(by.midtonesHue, midtones))
        .add(cast(by.highlightsHue, highlights))
        .add(cast(by.tone1Hue, by.tone1Amount * near(tone, by.tone1At)))
        .add(cast(by.tone2Hue, by.tone2Amount * near(tone, by.tone2At)))
        .add(cast(by.tone3Hue, by.tone3Amount * near(tone, by.tone3At)))
        .add(cast(by.tone4Hue, by.tone4Amount * near(tone, by.tone4At)));
    },
});
