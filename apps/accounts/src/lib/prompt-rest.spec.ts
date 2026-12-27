import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { isPromptResting, restPrompt } from "./prompt-rest";

const week = 7 * 24 * 60 * 60 * 1000;
const time = fc.integer({ min: 0, max: 4_000_000_000_000 });

const storageOf = (kept = new Map<string, string>()) => ({
  getItem: (key: string) => kept.get(key) ?? null,
  setItem: (key: string, value: string) => void kept.set(key, value),
});

describe("the prompt once closed", () => {
  it("rests for seven days, and not one moment more", async () => {
    await fc.assert(
      fc.property(time, fc.nat(2 * week), (closedAt, later) => {
        const storage = storageOf();
        restPrompt(storage, closedAt);
        expect(isPromptResting(storage, closedAt + later)).toBe(later < week);
      }),
    );
  });

  it("does not rest when nobody closed it, or when that can't be read", async () => {
    await fc.assert(
      fc.property(time, fc.string(), (now, junk) => {
        expect(isPromptResting(storageOf(), now)).toBe(false);
        fc.pre(Number.isNaN(Number(junk)));
        const storage = { ...storageOf(), getItem: () => junk };
        expect(isPromptResting(storage, now)).toBe(false);
      }),
    );
  });
});
