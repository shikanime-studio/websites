import type { SortieStatus } from "../types";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { pageOrder, sharedParts, shootParts } from "./page-parts";
import { SORTIE_STATUSES } from "./sortie";

const viewer = fc.constantFrom("visitor", "member", "owner");
const moment = fc.constantFrom("before", "day", "after");
const come = fc.constantFrom("day", "after");
const given = { moment, hasFiles: fc.boolean() };
const shoot = fc.record({
  ...given,
  status: fc.constantFrom<SortieStatus>(...SORTIE_STATUSES),
  photoCount: fc.nat({ max: 3 }),
  isOwner: fc.boolean(),
});
const shared = fc.record({
  ...given,
  kind: fc.constantFrom("shoot", "outing"),
  standing: viewer,
});

describe("shootParts", () => {
  it("has photos, files and the next step on the page from the day on", async () => {
    await fc.assert(
      fc.property(shoot, come, (of, now) => {
        expect(shootParts({ ...of, moment: now })).toMatchObject({
          photos: "page",
          files: "page",
          nextStep: "page",
        });
      }),
    );
  });

  it("never hides photos or files that are there, nor a request", async () => {
    await fc.assert(
      fc.property(shoot, (of) => {
        const { photos, files, nextStep } = shootParts(of);
        if (of.photoCount > 0) expect(photos).toBe("page");
        if (of.hasFiles) expect(files).toBe("page");
        if (of.status === "requested") expect(nextStep).toBe("page");
        expect([photos, files, nextStep]).not.toContain("nowhere");
      }),
    );
  });

  it("gives the invites to who runs it alone", async () => {
    await fc.assert(
      fc.property(shoot, (of) => {
        expect(shootParts(of).invites !== "nowhere").toBe(of.isOwner);
      }),
    );
  });
});

describe("sharedParts", () => {
  it("gives a visitor nothing but where everyone is, on the day", async () => {
    await fc.assert(
      fc.property(shared, (of) => {
        expect(sharedParts({ ...of, standing: "visitor" })).toEqual({
          files: "nowhere",
          nextStep: "nowhere",
          notes: "nowhere",
          positions: of.moment === "day" ? "page" : "nowhere",
        });
      }),
    );
  });

  it("puts nothing away on the day that someone may use", async () => {
    await fc.assert(
      fc.property(shared, (of) => {
        const { files, nextStep, positions } = sharedParts({
          ...of,
          moment: "day",
        });
        expect([files, nextStep, positions]).not.toContain("more");
      }),
    );
  });
});

describe("where everyone is", () => {
  it("is on the page on the day, and nowhere once it is over", async () => {
    await fc.assert(
      fc.property(shoot, shared, (one, other) => {
        expect(shootParts({ ...one, moment: "day" }).positions).toBe("page");
        expect(sharedParts({ ...other, moment: "day" }).positions).toBe("page");
        for (const { positions } of [
          shootParts({ ...one, moment: "after" }),
          sharedParts({ ...other, moment: "after" }),
        ]) {
          expect(positions).toBe("nowhere");
        }
      }),
    );
  });
});

describe("pageOrder", () => {
  const asked = fc.record({
    moment,
    isAsked: fc.boolean(),
    isUnsent: fc.boolean(),
  });

  it("names every part once, whatever the moment", async () => {
    const all = pageOrder({ moment: "before" }).toSorted();
    await fc.assert(
      fc.property(asked, (of) => {
        const order = pageOrder(of);
        expect(new Set(order).size).toBe(order.length);
        expect(order.toSorted()).toEqual(all);
      }),
    );
  });

  it("always has when and where, then who, then what is rare", async () => {
    await fc.assert(
      fc.property(asked, (of) => {
        const read = pageOrder(of).filter((name) =>
          ["whenWhere", "people", "notes", "invites"].includes(name),
        );
        expect(read).toEqual(["whenWhere", "people", "notes", "invites"]);
      }),
    );
  });

  it("begins with what there is to do now", async () => {
    await fc.assert(
      fc.property(asked, (of) => {
        const first = pageOrder(of)[0];
        if (of.isAsked) expect(first).toBe("nextStep");
        else if (of.moment === "day") expect(first).toBe("positions");
        else if (of.moment === "after") expect(first).toBe("photos");
        else expect(first).toBe(of.isUnsent ? "link" : "whenWhere");
      }),
    );
  });
});
