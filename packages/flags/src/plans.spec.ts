import { Struct } from "effect";
import { expect, it } from "vitest";
import { limits, Plan, studioLimits } from "./plans";

// There are few plans and limits, so all of them are checked.
it("names each limit once, as Flagship can, and counts whole things", () => {
  const all = Struct.keys(limits).map((name) => limits[name]);
  const keys = all.map(({ key }) => key);
  const studio = Object.values(studioLimits);
  keys.push(...studio.map(({ key }) => key));
  expect(new Set(keys).size).toBe(keys.length);
  for (const { key, ...amounts } of all) {
    expect(key).toMatch(/^limit(?:-[a-z]+)+$/);
    expect(Object.keys(amounts).sort()).toEqual([...Plan.literals].sort());
    for (const amount of Object.values(amounts)) {
      expect(Number.isSafeInteger(amount) && amount >= 0).toBe(true);
    }
  }
});

it("lets nobody keep more than everyone together may, nor that than is free", () => {
  const { most } = studioLimits.transfertBytes;
  expect(most).toBeLessThan(10 * 1000 ** 3);
  for (const { standard, studio } of [limits.transferBytes, limits.driveBytes])
    expect(Math.max(standard, studio)).toBeLessThan(most);
});

it("lets nobody have less on the studio plan", () => {
  for (const { standard, studio } of Object.values(limits)) {
    expect(studio).toBeGreaterThanOrEqual(standard);
  }
});
