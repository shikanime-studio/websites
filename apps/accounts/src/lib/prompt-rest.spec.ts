import { Duration } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { isPromptResting, restPrompt } from "./prompt-rest";

const span = fc.integer({ min: 1, max: 2_000_000_000 });
const time = fc.integer({ min: 0, max: 4_000_000_000_000 });

const storageOf = (kept = new Map<string, string>()) => ({
  getItem: (key: string) => kept.get(key) ?? null,
  setItem: (key: string, value: string) => void kept.set(key, value),
});

describe("the prompt once closed", () => {
  it("rests for as long as was decided, and not one moment more", async () => {
    await fc.assert(
      fc.property(
        time,
        span,
        fc.nat(4_000_000_000),
        (closedAt, rest, later) => {
          const storage = storageOf();
          restPrompt(storage, closedAt);
          const now = closedAt + later;
          const promptRestsFor = Duration.millis(rest);
          expect(isPromptResting(storage, { now, promptRestsFor })).toBe(
            later < rest,
          );
        },
      ),
    );
  });

  it("does not rest when nobody closed it, or when that can't be read", async () => {
    await fc.assert(
      fc.property(time, span, fc.string(), (now, rest, junk) => {
        const options = { now, promptRestsFor: Duration.millis(rest) };
        expect(isPromptResting(storageOf(), options)).toBe(false);
        fc.pre(Number.isNaN(Number(junk)));
        const storage = { ...storageOf(), getItem: () => junk };
        expect(isPromptResting(storage, options)).toBe(false);
      }),
    );
  });
});
