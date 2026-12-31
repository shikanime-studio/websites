import type { ReadingPage } from "./reading";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { labelAt } from "./reading";

const href = fc.stringMatching(/^\/[a-z]{1,8}$/);

/** Pages with others below them, each at an address of its own. */
const pages = fc
  .uniqueArray(fc.tuple(href, fc.string({ minLength: 1 })), {
    selector: ([address]) => address,
    minLength: 1,
  })
  .chain((all) =>
    fc.integer({ min: 0, max: all.length }).map((cut) => {
      const listed = all.map(([address, label]) => ({ href: address, label }));
      const [first, ...rest] = listed.slice(0, cut);
      const others: ReadingPage[] = listed.slice(cut);
      const list: ReadingPage[] = first
        ? [{ ...first, below: rest }, ...others]
        : others;
      return { listed, list };
    }),
  );

describe("the name of the page that is open", () => {
  it("is found however deep it stands", async () => {
    await fc.assert(
      fc.property(pages, ({ listed, list }) => {
        for (const page of listed) {
          expect(labelAt([{ pages: list }], page.href)).toBe(page.label);
        }
      }),
    );
  });

  it("is nothing for an address that is not listed", async () => {
    await fc.assert(
      fc.property(pages, href, ({ listed, list }, other) => {
        fc.pre(listed.every((page) => page.href !== other));
        expect(labelAt([{ pages: list }], other)).toBeUndefined();
      }),
    );
  });
});
