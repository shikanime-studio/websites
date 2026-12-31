import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { createIdentities, createMemory, createNames } from "./memory";

describe("createNames", () => {
  it("never gives two texts one number, however few it remembers", async () => {
    await fc.assert(
      fc.property(
        fc.array(fc.string({ maxLength: 3 })),
        fc.nat(20),
        (texts, most) => {
          const nameOf = createNames(most);
          const textOf = new Map<number, string>();
          for (const text of texts) {
            const name = nameOf(text);
            expect(textOf.get(name) ?? text).toBe(text);
            expect(nameOf(text)).toBe(name);
            textOf.set(name, text);
          }
        },
      ),
    );
  });

  it("gives equal texts one number, as long as it has room", async () => {
    await fc.assert(
      fc.property(fc.array(fc.string()), (texts) => {
        const nameOf = createNames();
        const first = texts.map(nameOf);
        expect(texts.map(nameOf)).toEqual(first);
      }),
    );
  });
});

describe("createIdentities", () => {
  it("tells things apart that look alike", async () => {
    await fc.assert(
      fc.property(fc.array(fc.nat(9)), (places) => {
        const things = Array.from({ length: 10 }, () => ({}));
        const identityOf = createIdentities();
        const ids = new Map(places.map((i) => [i, identityOf(things[i]!)]));
        expect(new Set(ids.values()).size).toBe(ids.size);
        for (const [i, id] of ids) expect(identityOf(things[i]!)).toBe(id);
      }),
    );
  });
});

interface Picture {
  readonly bytes: number;
  isGone: boolean;
}

const limits = fc.record({
  bytes: fc.nat(60),
  large: fc.nat(3),
  small: fc.nat(3),
  smallBytes: fc.constant(5),
});

const command = fc.oneof(
  fc.record({
    kind: fc.constant("keep" as const),
    name: fc.nat(6),
    bytes: fc.integer({ min: 1, max: 20 }),
  }),
  // The same picture under one more name.
  fc.record({
    kind: fc.constant("share" as const),
    name: fc.nat(6),
    other: fc.nat(6),
  }),
  fc.record({ kind: fc.constant("recall" as const), name: fc.nat(6) }),
  fc.record({ kind: fc.constant("forget" as const), photo: fc.nat(1) }),
  fc.record({ kind: fc.constant("next" as const), photo: fc.nat(1) }),
);

describe("createMemory", () => {
  it("holds what is there, drops the rest once, and stays in its limits", async () => {
    await fc.assert(
      fc.property(limits, fc.array(command), (limits, commands) => {
        const made: Picture[] = [];
        const memory = createMemory<Picture>({
          limits,
          bytesOf: ({ bytes }) => bytes,
          drop: (picture) => {
            expect(picture.isGone).toBe(false);
            picture.isGone = true;
          },
        });
        const photos = [{}, {}] as const;
        memory.begin(photos[0]);
        for (const one of commands) {
          if (one.kind === "keep") {
            const picture = { bytes: one.bytes, isGone: false };
            made.push(picture);
            memory.keep(one.name, picture);
          } else if (one.kind === "share") {
            const picture = memory.recall(one.other);
            if (picture) memory.keep(one.name, picture);
          } else if (one.kind === "recall") {
            expect(memory.recall(one.name)?.isGone ?? false).toBe(false);
          } else if (one.kind === "forget") {
            memory.forget(photos[one.photo]);
          } else {
            memory.settle();
            const left = made.filter(({ isGone }) => !isGone);
            const small = left.filter(({ bytes }) => bytes <= 5).length;
            const sum = left.reduce((all, { bytes }) => all + bytes, 0);
            expect(sum).toBeLessThanOrEqual(limits.bytes);
            expect(small).toBeLessThanOrEqual(limits.small);
            expect(left.length - small).toBeLessThanOrEqual(limits.large);
            memory.begin(photos[one.photo]!);
          }
          for (const picture of made) {
            expect(memory.holds(picture)).toBe(!picture.isGone);
          }
        }
        memory.forget();
        expect(made.every(({ isGone }) => isGone)).toBe(true);
        expect(memory.forget()).toBe(false);
      }),
    );
  });

  it("keeps what was used last", async () => {
    await fc.assert(
      fc.property(
        fc.uniqueArray(fc.nat(20), { minLength: 1 }),
        fc.nat(20),
        (names, large) => {
          const memory = createMemory<object>({
            limits: { bytes: Infinity, large, small: 0, smallBytes: 0 },
            bytesOf: () => 1,
            drop: () => undefined,
          });
          memory.begin({});
          for (const name of names) memory.keep(name, {});
          // Used in the opposite order.
          for (const name of [...names].reverse()) memory.recall(name);
          memory.settle();
          const left = names.filter((name) => memory.recall(name));
          expect(left).toEqual(names.slice(0, large));
        },
      ),
    );
  });

  it("knows what the last drawings went through, but not this one", async () => {
    await fc.assert(
      fc.property(fc.array(fc.string()), (steps) => {
        const memory = createMemory<object>({
          limits: { bytes: 0, large: 0, small: 0, smallBytes: 0 },
          bytesOf: () => 1,
          drop: () => undefined,
        });
        const walk = () => {
          memory.begin({});
          const names: number[] = [];
          for (const made of steps) {
            names.push(memory.name(names.at(-1) ?? null, made));
          }
          return names;
        };
        const first = walk();
        expect(new Set(first).size).toBe(steps.length);
        expect(first.some(memory.isSteady)).toBe(false);
        expect(walk()).toEqual(first);
        expect(first.every(memory.isSteady)).toBe(true);
      }),
    );
  });
});
