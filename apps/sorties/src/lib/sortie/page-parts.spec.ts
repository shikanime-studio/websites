import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { pageOrder, sharedParts } from "./page-parts";

const viewer = fc.constantFrom("visitor", "member", "owner");
const moment = fc.constantFrom("before", "day", "after");
const shared = fc.record({
  moment,
  standing: viewer,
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

  it("asks nothing of who is on it, who sees the files", async () => {
    await fc.assert(
      fc.property(
        shared,
        fc.constantFrom("member", "owner"),
        (of, standing) => {
          const has = sharedParts({ ...of, standing });
          expect(has.answer).toBe(false);
          expect(has.files).toBe(true);
          expect(has.positions).toBe(of.moment !== "after");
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

/** All there are. */
const PARTS = 10;

describe("pageOrder", () => {
  const asked = fc.record({
    moment,
    isUnsent: fc.boolean(),
  });

  it("names every part once, whatever the moment", async () => {
    await fc.assert(
      fc.property(asked, (of) => {
        const order = pageOrder(of);
        expect(new Set(order).size).toBe(order.length);
        expect(order.length).toBe(PARTS);
      }),
    );
  });

  it("always has when and where, then who, then what is rare", async () => {
    await fc.assert(
      fc.property(asked, (of) => {
        const read = pageOrder(of).filter((name) =>
          ["whenWhere", "people", "notes", "subjects"].includes(name),
        );
        expect(read).toEqual(["whenWhere", "people", "notes", "subjects"]);
      }),
    );
  });

  it("begins with what there is to do now", async () => {
    await fc.assert(
      fc.property(asked, (of) => {
        const order = pageOrder(of);
        // A guest is asked before anything else.
        expect(order[0]).toBe("answer");
        const first = order[1];
        if (of.moment === "day") expect(first).toBe("positions");
        else if (of.moment === "after") expect(first).toBe("photos");
        else expect(first).toBe(of.isUnsent ? "link" : "whenWhere");
      }),
    );
  });
});
