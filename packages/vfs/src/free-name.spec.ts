import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { freeName } from "./free-name";

describe("freeName", () => {
  it("keeps a name that is free, and never gives one that is taken", async () => {
    const name = fc.oneof(
      fc.string({ minLength: 1 }),
      fc.constantFrom("a", "a.jpg", "a (2).jpg", ".env", "a.tar.gz"),
    );
    await fc.assert(
      fc.property(fc.array(name, { minLength: 1 }), (names) => {
        const taken = new Set<string>();
        for (const one of names) {
          const free = freeName(one, taken);
          expect(taken.has(free)).toBe(false);
          if (!taken.has(one)) expect(free).toBe(one);
          taken.add(free);
        }
        expect(taken.size).toBe(names.length);
      }),
    );
  });

  it("counts before the ending, so the kind of file stays", () => {
    const taken = new Set(["a.jpg", "a (2).jpg", ".env", "b"]);
    expect(freeName("a.jpg", taken)).toBe("a (3).jpg");
    expect(freeName(".env", taken)).toBe(".env (2)");
    expect(freeName("b", taken)).toBe("b (2)");
  });
});
