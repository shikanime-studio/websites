import { Denied, NotFound, Unavailable } from "@shikanime-studio/vfs";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { refusalOf } from "./refusal";

const where = fc.record({
  project: fc.option(fc.uuid()),
  isSignedIn: fc.boolean(),
  isNotConnected: fc.boolean(),
});

describe("refusalOf", () => {
  it("is about the folder unless someone was refused", async () => {
    const other = fc.oneof(
      fc.anything(),
      fc.constantFrom(
        new NotFound({ id: "a" }),
        new Unavailable({ message: "a" }),
      ),
    );
    await fc.assert(
      fc.property(other, where, (error, at) => {
        expect(refusalOf(error, at)).toBe("unreadable");
      }),
    );
  });

  it("asks for the projects only of who is signed in and has not yet", async () => {
    await fc.assert(
      fc.property(where, (at) => {
        const refusal = refusalOf(new Denied(), at);
        expect(refusal === "private").toBe(at.project === null);
        expect(refusal === "connect").toBe(
          at.project !== null && at.isSignedIn && at.isNotConnected,
        );
      }),
    );
  });
});
