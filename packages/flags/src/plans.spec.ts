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

it("lets nobody keep more than everyone together may", () => {
  const { transfertBytes, boitesBytes } = studioLimits;
  for (const [limit, { most }] of [
    [limits.transferBytes, transfertBytes],
    [limits.driveBytes, transfertBytes],
    [limits.boxBytes, boitesBytes],
  ] as const)
    expect(Math.max(limit.standard, limit.studio)).toBeLessThan(most);
});

it("keeps all apps together within what is free, with 1 GB to spare", () => {
  const all = Object.values(studioLimits).map(({ most }) => most);
  const together = all.reduce((sum, most) => sum + most, 0);
  expect(together).toBeLessThanOrEqual(9 * 1000 ** 3);
});

it("lets nobody have less on the studio plan", () => {
  for (const { standard, studio } of Object.values(limits)) {
    expect(studio).toBeGreaterThanOrEqual(standard);
  }
});
