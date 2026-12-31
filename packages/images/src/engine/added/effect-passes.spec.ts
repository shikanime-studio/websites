import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { anyPassesPlan, waysOf } from "../../testings/added-effect";
import {
  drawsOf,
  furthest,
  mostKept,
  MostPasses,
  neededPasses,
  readsWhatIsThere,
  stepsOf,
} from "./effect-passes";

describe("readsWhatIsThere", () => {
  it("takes passes that only read those before them", async () => {
    await fc.assert(
      fc.property(anyPassesPlan, (plan) => {
        expect(readsWhatIsThere(plan)).toBe(true);
      }),
    );
  });

  it("refuses to read what comes later, is missing, or is itself once", async () => {
    const wrong = anyPassesPlan
      .filter(({ passes }) => passes.length > 0)
      .chain((plan) =>
        fc.record({
          plan: fc.constant(plan),
          at: fc.nat(plan.passes.length - 1),
        }),
      );
    await fc.assert(
      fc.property(wrong, fc.nat(), ({ plan: { passes, reads }, at }, seed) => {
        const later = [...passes.slice(at).map(({ name }) => name), "no one"];
        const read = later[seed % later.length]!;
        const changed = passes.map((pass, index) =>
          index === at ? { ...pass, times: 1, reads: [read] } : pass,
        );
        expect(readsWhatIsThere({ passes: changed, reads })).toBe(false);
        expect(readsWhatIsThere({ passes, reads: ["no one"] })).toBe(false);
      }),
    );
  });
});

describe("neededPasses", () => {
  it("has those on a way to the result, in their order, and no others", async () => {
    await fc.assert(
      fc.property(anyPassesPlan, (plan) => {
        const onAWay = new Set(waysOf(plan).flat());
        expect(neededPasses(plan)).toEqual(
          plan.passes.filter(({ name }) => onAWay.has(name)),
        );
      }),
    );
  });
});

describe("stepsOf", () => {
  it("keeps each drawing for as long as it is read, and no longer", async () => {
    await fc.assert(
      fc.property(anyPassesPlan, (plan) => {
        const kept = new Set<string>();
        let most = 0;
        for (const { name, reads, times, done } of stepsOf(plan)) {
          for (const read of reads) {
            expect(kept.has(read) || read === name).toBe(true);
          }
          most = Math.max(most, kept.size + (times > 1 ? 2 : 1));
          kept.add(name);
          for (const read of done) expect(kept.delete(read)).toBe(true);
        }
        expect(kept).toEqual(new Set(plan.reads));
        expect(mostKept(plan)).toBe(most);
      }),
    );
  });
});

describe("drawsOf", () => {
  it("counts every time, and the result", async () => {
    await fc.assert(
      fc.property(anyPassesPlan, (plan) => {
        const all = plan.passes.flatMap(({ name, times }) =>
          Array.from({ length: times }, () => name),
        );
        expect(drawsOf(plan)).toBe(all.length + 1);
      }),
    );
  });
});

describe("furthest", () => {
  const fars = fc.array(fc.nat({ max: 100 }), {
    ...{ minLength: MostPasses, maxLength: MostPasses },
  });

  it("goes the longest way", async () => {
    await fc.assert(
      fc.property(anyPassesPlan, fars, fc.nat(), (plan, fars, own) => {
        const far = new Map(
          plan.passes.map(({ name }, index) => [name, fars[index]!]),
        );
        const times = new Map(
          plan.passes.map(({ name, times }) => [name, times]),
        );
        const lengths = waysOf(plan).map((way) =>
          way.reduce(
            (sum, name) => sum + far.get(name)! * times.get(name)!,
            own,
          ),
        );
        const found = furthest(plan, (name) =>
          name === null ? own : far.get(name),
        );
        expect(found).toBe(Math.max(...lengths));
      }),
    );
  });

  it("does not know if a pass on a way does not say", async () => {
    await fc.assert(
      fc.property(anyPassesPlan, fc.nat(), (plan, seed) => {
        const silent = plan.passes[seed % (plan.passes.length + 1)]?.name;
        const found = furthest(plan, (name) =>
          name !== null && name === silent ? undefined : 0,
        );
        const counts = waysOf(plan).flat().includes(silent);
        expect(found).toBe(counts ? undefined : 0);
        expect(furthest(plan, (name) => (name === null ? undefined : 0))).toBe(
          undefined,
        );
      }),
    );
  });
});
