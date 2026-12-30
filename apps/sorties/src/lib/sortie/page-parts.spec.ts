import type { SortieStatus } from "../types";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { sharedParts, shootParts } from "./page-parts";
import { SORTIE_STATUSES } from "./sortie";

const viewer = fc.constantFrom("visitor", "member", "owner");
const day = fc
  .date({
    min: new Date("2020-01-01"),
    max: new Date("2040-01-01"),
    noInvalidDate: true,
  })
  .map((date) => date.toISOString().slice(0, 10));
const moment = {
  plan: fc.option(fc.record({ viewer, windowStartsOn: fc.option(day) })),
  startsLocal: fc.option(day),
  hasCome: fc.boolean(),
  hasFiles: fc.boolean(),
};
const shoot = fc.record({
  ...moment,
  status: fc.constantFrom<SortieStatus>(...SORTIE_STATUSES),
  photoCount: fc.nat({ max: 3 }),
  isOwner: fc.boolean(),
});
const shared = fc.record({
  ...moment,
  kind: fc.constantFrom("shoot", "outing"),
  standing: viewer,
});

describe("shootParts", () => {
  it("has photos, files and the next step on the page from the day on", async () => {
    await fc.assert(
      fc.property(shoot, (given) => {
        const spots = shootParts({ ...given, hasCome: true });
        expect(spots).toMatchObject({
          photos: "page",
          files: "page",
          nextStep: "page",
        });
      }),
    );
  });

  it("never hides photos or files that are there, nor a request", async () => {
    await fc.assert(
      fc.property(shoot, (given) => {
        const { photos, files, nextStep } = shootParts(given);
        if (given.photoCount > 0) expect(photos).toBe("page");
        if (given.hasFiles) expect(files).toBe("page");
        if (given.status === "requested") expect(nextStep).toBe("page");
        expect([photos, files, nextStep]).not.toContain("nowhere");
      }),
    );
  });

  it("gives the invites to who runs it alone", async () => {
    await fc.assert(
      fc.property(shoot, (given) => {
        expect(shootParts(given).invites !== "nowhere").toBe(given.isOwner);
      }),
    );
  });
});

describe("sharedParts", () => {
  it("gives a visitor nothing but where everyone is, on the day", async () => {
    await fc.assert(
      fc.property(shared, (given) => {
        const spots = sharedParts({ ...given, standing: "visitor" });
        expect(spots).toMatchObject({
          files: "nowhere",
          nextStep: "nowhere",
          positions: given.hasCome ? "page" : "nowhere",
        });
      }),
    );
  });

  it("puts nothing away on the day that someone may use", async () => {
    await fc.assert(
      fc.property(shared, (given) => {
        const { files, nextStep, positions } = sharedParts({
          ...given,
          hasCome: true,
        });
        expect([files, nextStep, positions]).not.toContain("more");
      }),
    );
  });
});

describe("the planner", () => {
  it("is on the page while there is no date, or one is looked for", async () => {
    await fc.assert(
      fc.property(shoot, (given) => {
        const { planner } = shootParts(given);
        const isLooking =
          given.startsLocal === null || (given.plan?.windowStartsOn ?? null);
        if (planner !== "nowhere") {
          expect(planner).toBe(isLooking ? "page" : "more");
        }
        if (given.plan === null || given.plan.viewer === "visitor") {
          expect(planner).toBe("nowhere");
        }
      }),
    );
  });
});
