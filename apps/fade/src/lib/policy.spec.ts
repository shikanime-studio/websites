import { Settings } from "@shikanime-studio/std";
import { Duration, Effect, Exit } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { usual } from "../testings/policy";
import { fillPolicy, sharingPolicy } from "./policy";

const toldOf = (told: object) => Settings.decided(told);

describe("what Fade decides", () => {
  it("holds together when it is told nothing", () => {
    const { edge, within, rest, round } = usual.page;
    expect(edge.step).toBeLessThan(edge.card);
    expect(edge.card).toBeLessThan(edge.page);
    // Fade waits for Sorties, which waits for Transfert.
    expect(Duration.isGreaterThan(within.sending, within.sent)).toBe(true);
    expect(Duration.isGreaterThan(round.box, rest.box)).toBe(true);
    expect(usual.page.fill.models.length).toBeGreaterThan(0);
  });

  it("begins to fill with the models that it is told", async () => {
    const model = fc.stringMatching(/^[a-z]{1,9}\/[a-z\d.-]{1,20}$/);
    await fc.assert(
      fc.property(fc.array(model, { minLength: 1 }), (models) => {
        const told = { VITE_FILL_MODELS: models.join(",") };
        const policy = Effect.runSync(toldOf(told)(fillPolicy));
        expect(policy.models).toEqual(models);
      }),
    );
  });

  it("takes no limit that would let nobody in", async () => {
    await fc.assert(
      fc.property(fc.integer({ min: -500, max: 500 }), (people) => {
        const told = { PROJECT_PEOPLE_MOST: String(people) };
        const policy = Effect.runSyncExit(toldOf(told)(sharingPolicy));
        expect(Exit.isSuccess(policy)).toBe(people > 0);
      }),
    );
  });
});
