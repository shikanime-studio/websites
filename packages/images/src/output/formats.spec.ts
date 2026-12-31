import { Schema } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  choicesFor,
  ExportFormatSchema,
  ExportOptionsSchema,
  formats,
  settleOptions,
} from "./formats";
import { anyOptions } from "./formats-fixture";
import { FullSize } from "./resize";

describe("formats", () => {
  it("offer no choice twice", () => {
    for (const type of ExportFormatSchema.literals) {
      const { standard, high, losses } = formats[type];
      const lists: ReadonlyArray<readonly unknown[]> = [
        ...[standard, high].flatMap((it) => (it ? [it.depths, it.spaces] : [])),
        losses,
      ];
      for (const list of lists) expect(new Set(list).size).toBe(list.length);
    }
  });
});

describe("settleOptions", () => {
  it("is something the format can do", async () => {
    await fc.assert(
      fc.property(anyOptions, (options) => {
        const settled = settleOptions(options);
        const { depths, spaces } = choicesFor(settled.type, settled.range);
        expect(settled.type).toBe(options.type);
        expect(depths).toContain(settled.depth);
        expect(spaces).toContain(settled.space);
        expect(formats[settled.type].losses).toContain(settled.loss);
        if (!formats[settled.type].high) expect(settled.range).toBe("standard");
        expect(settled.headroom).toBeGreaterThanOrEqual(1);
        expect(settled.headroom).toBeLessThanOrEqual(4);
      }),
    );
  });

  it("keeps what was chosen where the format can do it", async () => {
    await fc.assert(
      fc.property(anyOptions, (options) => {
        const settled = settleOptions(options);
        const { type, depth, space, range, loss, longEdge, resize } = options;
        const { depths, spaces } = choicesFor(type, settled.range);
        const byEdge = longEdge && { by: "long", to: longEdge };
        expect(settled.resize).toEqual(resize ?? byEdge ?? FullSize);
        for (const key of ["resolution", "notes", "sharpening"] as const) {
          if (options[key]) expect(settled[key]).toBe(options[key]);
        }
        if (range && formats[type].high) expect(settled.range).toBe(range);
        for (const [list, wanted, got] of [
          [depths, depth, settled.depth],
          [spaces, space, settled.space],
          [formats[type].losses, loss, settled.loss],
        ] as const) {
          const isThere = new Set<unknown>(list).has(wanted);
          expect(got).toBe(isThere ? wanted : list[0]);
        }
        expect(settleOptions(settled)).toEqual(settled);
      }),
    );
  });

  it("goes by what was saved before there was more to choose", async () => {
    await fc.assert(
      fc.property(anyOptions, ({ type, quality }) => {
        const saved: unknown = JSON.parse(JSON.stringify({ type, quality }));
        const options = Schema.decodeUnknownSync(ExportOptionsSchema)(saved);
        expect(settleOptions(options)).toMatchObject({
          ...{ type, quality, range: "standard", space: "srgb" },
        });
      }),
    );
  });
});
