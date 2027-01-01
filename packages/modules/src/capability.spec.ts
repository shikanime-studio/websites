import { Option, Schema } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { Address, fromKey, keyOf, leaksWith } from "./capability";
import { anyCapability } from "./testings/capability";

const isPrivate = (tag: string) => tag === "look" || tag === "know";

describe("capabilities", () => {
  it("tells what can leave only with the new one", async () => {
    await fc.assert(
      fc.property(anyCapability, fc.array(anyCapability), (asked, allowed) => {
        const leaks = leaksWith(asked, allowed);
        for (const { what, where } of leaks) {
          expect(isPrivate(what._tag)).toBe(true);
          expect(where._tag).toBe("network");
          expect([what, where]).toContain(asked);
        }
        const others = allowed.filter(({ _tag }) =>
          isPrivate(asked._tag)
            ? _tag === "network"
            : asked._tag === "network" && isPrivate(_tag),
        );
        expect(leaks).toHaveLength(others.length);
      }),
    );
  });

  it("has one key for each", async () => {
    await fc.assert(
      fc.property(anyCapability, anyCapability, (a, b) => {
        const isSame = JSON.stringify(a) === JSON.stringify(b);
        expect(keyOf(a) === keyOf(b)).toBe(isSame);
      }),
    );
  });

  it("is found by its key", async () => {
    await fc.assert(
      fc.property(anyCapability, (capability) => {
        expect(fromKey(keyOf(capability))).toEqual(Option.some(capability));
      }),
    );
    expect(fromKey("camera")).toEqual(Option.none());
    expect(fromKey("network:")).toEqual(Option.none());
  });

  it("takes an address with nothing around it", async () => {
    const around = fc.constantFrom(
      (host: string) => `https://${host}`,
      (host: string) => `${host}/path`,
      (host: string) => `me@${host}`,
      (host: string) => `${host}:8080`,
      (host: string) => `*.${host}`,
      (host: string) => `${host}\n`,
    );
    await fc.assert(
      fc.property(fc.domain(), around, (host, wrap) => {
        expect(Schema.is(Address)(wrap(host.toLowerCase()))).toBe(false);
      }),
    );
    expect(Schema.is(Address)("localhost")).toBe(false);
    expect(Schema.is(Address)("127.0.0.1")).toBe(false);
  });
});
