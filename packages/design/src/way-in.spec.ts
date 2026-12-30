import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { wayIn } from "./way-in";

describe("the way in", () => {
  it("is a link to a page, a press for the rest, and greyed on the page", async () => {
    await fc.assert(
      fc.property(
        fc.oneof(
          fc.webPath(),
          fc.func(fc.constant(undefined)),
          fc.constant(null),
        ),
        (signIn) => {
          const { href, clickAction, isDisabled } = {
            href: null,
            clickAction: null,
            isDisabled: false,
            ...wayIn(signIn),
          };
          expect(isDisabled).toBe(signIn === null);
          expect(href ?? clickAction).toBe(signIn);
        },
      ),
    );
  });
});
