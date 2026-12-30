// @vitest-environment node
import { Redacted } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { unsubscribeLinks } from "./unsubscribe-link";

const id = fc.oneof(fc.uuid(), fc.string({ minLength: 1 }));
const secret = fc.string({ minLength: 1 });
const letter = /^[\w.-]+$/;

describe("a link that ends emails", () => {
  it("says whose it is, and is an address as it stands", async () => {
    await fc.assert(
      fc.property(secret, id, (secret, id) => {
        const { tokenOf, ownerOf } = unsubscribeLinks(Redacted.make(secret));
        expect(ownerOf(tokenOf(id))).toBe(id);
        expect(tokenOf(id)).toMatch(letter);
      }),
    );
  });

  it("is nobody's when another secret made it, or none did", async () => {
    await fc.assert(
      fc.property(secret, secret, id, fc.string(), (a, b, id, any) => {
        fc.pre(a !== b);
        const { ownerOf } = unsubscribeLinks(Redacted.make(a));
        expect(
          ownerOf(unsubscribeLinks(Redacted.make(b)).tokenOf(id)),
        ).toBeNull();
        expect(ownerOf(any)).toBeNull();
      }),
    );
  });

  it("can't be turned into someone else's", async () => {
    await fc.assert(
      fc.property(secret, id, id, (secret, mine, theirs) => {
        fc.pre(mine !== theirs);
        const { tokenOf, ownerOf } = unsubscribeLinks(Redacted.make(secret));
        const [name] = tokenOf(theirs).split(".");
        const [, signature] = tokenOf(mine).split(".");
        expect(ownerOf(`${name}.${signature}`)).toBeNull();
      }),
    );
  });
});
