import { describe, expect, it } from "vitest";
import { isKey } from "./keys";

describe("isKey", () => {
  const digits = Array.from({ length: 10 }, (_, digit) => `${digit}`);

  it("knows a digit wherever a keyboard has it", () => {
    for (const wanted of digits) {
      for (const pressed of digits) {
        for (const code of [`Digit${pressed}`, `Numpad${pressed}`]) {
          // What a French keyboard types there without Shift.
          expect(isKey({ key: "&", code }, wanted)).toBe(wanted === pressed);
        }
      }
    }
  });

  it("knows a letter by what it types", () => {
    expect(isKey({ key: "a", code: "KeyQ" }, "a")).toBe(true);
    expect(isKey({ key: "q", code: "KeyA" }, "a")).toBe(false);
  });
});
