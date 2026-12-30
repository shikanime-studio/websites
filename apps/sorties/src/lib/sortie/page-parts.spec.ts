import type { SortieStatus } from "../types";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { pageOrder, sharedParts, shootParts } from "./page-parts";
import { SORTIE_STATUSES } from "./sortie";

const viewer = fc.constantFrom("visitor", "member", "owner");
const moment = fc.constantFrom("before", "day", "after");
const shoot = fc.record({
  moment,
  status: fc.constantFrom<SortieStatus>(...SORTIE_STATUSES),
  photoCount: fc.nat({ max: 3 }),
  isOwner: fc.boolean(),
});
const shared = fc.record({
  moment,
  standing: viewer,
  isInvited: fc.boolean(),
});

describe("shootParts", () => {
  it("has photos when there are some, and a step when it was asked for", async () => {
    await fc.assert(
      fc.property(shoot, (of) => {
        expect(shootParts(of)).toEqual({
          photos: of.photoCount > 0,
          nextStep: of.status === "requested",
          positions: of.moment !== "after",
          invites: of.isOwner,
        });
      }),
    );
  });
});

describe("sharedParts", () => {
  it("asks a guest whether they come, until it is over", async () => {
    await fc.assert(
      fc.property(shared, (of) => {
        expect(sharedParts({ ...of, standing: "visitor" })).toEqual({
          answer: of.moment !== "after",
          files: false,
          positions: of.moment === "day",
          link: false,
          notes: false,
          brief: true,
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
          const has = sharedParts({ ...of, standing });
          expect(has.answer).toBe(of.isInvited && of.moment !== "after");
          expect(has.files).toBe(true);
        },
      ),
    );
  });

  it("shows the notes once, to write or to read", async () => {
    await fc.assert(
      fc.property(shared, (of) => {
        const { notes, brief } = sharedParts(of);
        expect(notes).toBe(!brief);
        expect(notes).toBe(of.standing === "owner");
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
