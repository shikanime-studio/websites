import { anyColor, anyLevel } from "@shikanime-studio/images/testings/plugin";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { applyColor } from "../src/testings/drawing";
import channels from "./channels";

const names = ["red", "green", "blue"] as const;
const title = (name: string) => name[0]!.toUpperCase() + name.slice(1);
const share = fc.double({ min: -1, max: 1, noNaN: true });

/** Every channel made of these shares of red, green and blue. */
const same = (shares: readonly number[]) =>
  Object.fromEntries(
    names.flatMap((to) =>
      names.map((from, i) => [`${to}From${title(from)}`, shares[i]!]),
    ),
  );

describe("channels", () => {
  it("puts any channel in the place of any other", async () => {
    const order = fc.tuple(fc.nat(2), fc.nat(2), fc.nat(2));
    await fc.assert(
      fc.property(anyColor, order, (color, from) => {
        const params = Object.fromEntries(
          names.flatMap((to, i) =>
            names.map((name, j) => [
              `${to}From${title(name)}`,
              Number(from[i] === j),
            ]),
          ),
        );
        applyColor(channels, params, color).forEach((value, i) => {
          expect(value).toBeCloseTo(color[from[i]!]!, 5);
        });
      }),
    );
  });

  it("keeps a gray when the shares add up to 1", async () => {
    await fc.assert(
      fc.property(anyLevel, share, share, (gray, a, b) => {
        const params = same([a, b, 1 - a - b].map((v) => Math.max(-2, v)));
        for (const value of applyColor(channels, params, [gray, gray, gray])) {
          expect(value).toBeCloseTo(gray, 4);
        }
      }),
    );
  });

  it("makes black and white of the same mix in each channel", async () => {
    await fc.assert(
      fc.property(anyColor, fc.tuple(share, share, share), (color, shares) => {
        const [r, g, b] = applyColor(channels, same(shares), color);
        expect(g).toBeCloseTo(r, 5);
        expect(b).toBeCloseTo(r, 5);
      }),
    );
  });
});
