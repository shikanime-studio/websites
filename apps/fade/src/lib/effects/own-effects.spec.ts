import { anyAddedEffect } from "@shikanime-studio/images/testings/added-effect";
import { Option } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  idIn,
  isRewritten,
  ownEffectFrom,
  placeOfLine,
  pluginOf,
  sourceForUpdate,
  withFreeId,
} from "./own-effects";

const kept = fc.record(
  {
    ...{ key: fc.string(), source: fc.string() },
    addedAt: fc.nat(),
    origin: fc.record({ id: fc.string(), source: fc.string() }),
  },
  { requiredKeys: ["key", "source", "addedAt"] },
);

describe("ownEffectFrom", () => {
  it("reads back what was kept", async () => {
    await fc.assert(
      fc.property(kept, anyAddedEffect, (own, effect) => {
        const read = Option.getOrNull(ownEffectFrom({ ...own, effect }));
        expect(read).toEqual({ ...own, effect });
      }),
    );
  });

  it("keeps the source of an effect that this Fade can't draw", async () => {
    await fc.assert(
      fc.property(kept, anyAddedEffect, fc.nat(), (own, effect, format) => {
        fc.pre(format !== effect.format);
        const other = { ...own, effect: { ...effect, format } };
        expect(Option.getOrNull(ownEffectFrom(other))).toEqual(own);
      }),
    );
  });

  it("takes anything, and gives what is no effect away", async () => {
    await fc.assert(
      fc.property(fc.anything(), (record) => {
        expect(Option.isNone(ownEffectFrom(record))).toBe(true);
      }),
    );
  });
});

describe("pluginOf", () => {
  it("is the same for the same effect", async () => {
    await fc.assert(
      fc.property(anyAddedEffect, (effect) => {
        expect(pluginOf(effect)).toBe(pluginOf(effect));
        expect(pluginOf(effect).id).toBe(effect.declaration.id);
      }),
    );
  });
});

describe("withFreeId", () => {
  const id = fc.stringMatching(/^[a-z]{1,6}$/);

  it("gives an effect an id that is free, and changes nothing else", async () => {
    const taken = fc
      .tuple(id, fc.array(id), fc.nat({ max: 6 }))
      .map(([own, others, copies]) => ({
        own,
        ids: [
          ...others,
          ...[
            own,
            ...Array.from({ length: copies }, (_, i) => `${own}${i + 2}`),
          ],
        ].slice(copies === 0 ? others.length + 1 : 0),
      }));
    const quote = fc.constantFrom('"', "'", "`");
    await fc.assert(
      fc.property(taken, quote, fc.string(), ({ own, ids }, mark, rest) => {
        const sourceOf = (id: string) => `({ id: ${mark}${id}${mark} })${rest}`;
        const changed = withFreeId(sourceOf(own), (one) => ids.includes(one));
        const free = idIn(changed)!;
        expect(ids).not.toContain(free);
        expect(free.startsWith(own)).toBe(true);
        expect(changed).toBe(sourceOf(free));
        if (!ids.includes(own)) expect(free).toBe(own);
      }),
    );
  });
});

describe("an effect from the marketplace", () => {
  const id = fc.stringMatching(/^[a-z]{1,6}$/);
  const sourceOf = (id: string, rest: string) => `({ id: "${id}" })${rest}`;
  const ownOf = (source: string, listed: string) => ({
    ...{ key: "", addedAt: 0, source },
    origin: { id: "", source: listed },
  });

  it("is its author's under any id, until its code changes", async () => {
    await fc.assert(
      fc.property(id, id, fc.string(), fc.string(), (id, own, rest, other) => {
        const listed = sourceOf(id, rest);
        const same = ownOf(sourceOf(own, rest), listed);
        expect(isRewritten(same)).toBe(false);
        const changed = ownOf(sourceOf(own, other), listed);
        expect(isRewritten(changed)).toBe(other !== rest);
        const { origin: _, ...written } = changed;
        expect(isRewritten(written)).toBe(false);
      }),
    );
  });

  it("keeps its id in an update, and is its author's again", async () => {
    await fc.assert(
      fc.property(id, id, fc.string(), fc.string(), (id, own, rest, next) => {
        const listed = sourceOf(id, next);
        const before = ownOf(sourceOf(own, rest), sourceOf(id, ""));
        const source = sourceForUpdate(before, listed);
        expect(source).toBe(sourceOf(own, next));
        expect(isRewritten(ownOf(source, listed))).toBe(false);
      }),
    );
  });
});

describe("placeOfLine", () => {
  it("finds a line of any text, and the nearest for one that is not there", async () => {
    const lines = fc.array(fc.stringMatching(/^[^\n]*$/), { minLength: 1 });
    await fc.assert(
      fc.property(lines, fc.integer(), (all, line) => {
        const [start, end] = placeOfLine(all.join("\n"), line);
        const nearest = Math.min(Math.max(line, 1), all.length);
        expect(all.join("\n").slice(start, end)).toBe(all[nearest - 1]);
      }),
    );
  });
});
