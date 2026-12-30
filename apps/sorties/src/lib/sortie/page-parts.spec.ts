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
  standing: viewer,
  isInvited: fc.boolean(),
});

describe("shootParts", () => {
  it("has files on the page from the day on", async () => {
    await fc.assert(
      fc.property(shoot, come, (of, now) => {
        expect(shootParts({ ...of, moment: now })).toMatchObject({
          files: "page",
        });
      }),
    );
  });

  it("never hides photos or files that are there, nor a request", async () => {
    await fc.assert(
      fc.property(shoot, (of) => {
        const { photos, files, nextStep } = shootParts(of);
        // Sorties takes no photos itself: it has them, or it never will.
        expect(photos).toBe(of.photoCount > 0 ? "page" : "nowhere");
        if (of.hasFiles) expect(files).toBe("page");
        // Only a request waits for someone.
        expect(nextStep).toBe(of.status === "requested" ? "page" : "nowhere");
        expect(files).not.toBe("nowhere");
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
  it("asks a guest whether they come, until it is over", async () => {
    await fc.assert(
      fc.property(shared, (of) => {
        expect(sharedParts({ ...of, standing: "visitor" })).toEqual({
          answer: of.moment === "after" ? "nowhere" : "page",
          files: "nowhere",
          notes: "nowhere",
          positions: of.moment === "day" ? "page" : "nowhere",
        });
      }),
    );
  });

  it("asks nothing of who is on it, but to take a role", async () => {
    await fc.assert(
      fc.property(
        shared,
        fc.constantFrom("member", "owner"),
        (of, standing) => {
          expect(sharedParts({ ...of, standing }).answer).toBe(
            of.isInvited && of.moment !== "after" ? "page" : "nowhere",
          );
        },
      ),
    );
  });

  it("puts nothing away on the day that someone may use", async () => {
    await fc.assert(
      fc.property(shared, (of) => {
        const { files, positions } = sharedParts({
          ...of,
          moment: "day",
        });
        expect([files, positions]).not.toContain("more");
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

/** All there are, without the answer that a request waits for. */
const PARTS = 11;

describe("pageOrder", () => {
  const asked = fc.record({
    moment,
    isAsked: fc.boolean(),
    isUnsent: fc.boolean(),
  });

  it("names every part once, whatever the moment", async () => {
    await fc.assert(
      fc.property(asked, (of) => {
        const order = pageOrder(of);
        expect(new Set(order).size).toBe(order.length);
        const rest = order.filter((name) => name !== "nextStep");
        expect(rest.length).toBe(PARTS);
        expect(order.length - rest.length).toBe(of.isAsked ? 1 : 0);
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
        const order = pageOrder(of);
        // A guest is asked before anything else, once it is accepted.
        expect(order.indexOf("answer")).toBe(of.isAsked ? 1 : 0);
        const first = order.filter((name) => name !== "answer")[0];
        if (of.isAsked) expect(first).toBe("nextStep");
        else if (of.moment === "day") expect(first).toBe("positions");
        else if (of.moment === "after") expect(first).toBe("photos");
        else expect(first).toBe(of.isUnsent ? "link" : "whenWhere");
      }),
    );
  });
});
