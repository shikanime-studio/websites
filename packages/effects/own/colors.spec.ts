import type { ColorEffect } from "../src/photo-effect";
import { anyColor, anyLevel } from "@shikanime-studio/images/testings/plugin";
import { Record } from "effect";
import * as fc from "fast-check";
import { d } from "typegpu";
import { describe, expect, it } from "vitest";
import { applyColor } from "../src/testings/drawing";
import channels from "./channels";
import color from "./color";
import colorTone from "./color-tone";
import light from "./light";
import makeup from "./makeup";
import mixer from "./mixer";
import recolor from "./recolor";
import saturation from "./saturation";
import vignette from "./vignette";
import wheels from "./wheels";
import whiten from "./whiten";

const place = fc.tuple(anyLevel, anyLevel).map(([x, y]) => d.vec2f(x, y));

/** The rules that every effect of colors follows, whatever it does. */
const follows = <Name extends string, Curves extends string>(
  effect: ColorEffect<Name, Curves>,
) =>
  describe(effect.id, () => {
    it("leaves any color alone by default", async () => {
      await fc.assert(
        fc.property(anyColor, place, (before, at) => {
          applyColor(effect, {}, before, at).forEach((value, i) => {
            expect(value).toBeCloseTo(before[i]!, 5);
          });
        }),
      );
    });

    it("gives a number for any setting", async () => {
      const settings = fc.record(
        Record.map(effect.sliders, ({ min, max }) =>
          fc.double({ min, max, noNaN: true }),
        ),
      );
      await fc.assert(
        fc.property(anyColor, settings, place, (before, set, at) => {
          for (const value of applyColor(effect, set, before, at)) {
            expect(Number.isFinite(value)).toBe(true);
          }
        }),
      );
    });
  });

follows(channels);
follows(color);
follows(colorTone);
follows(light);
follows(makeup);
follows(mixer);
follows(recolor);
follows(saturation);
follows(vignette);
follows(wheels);
follows(whiten);
