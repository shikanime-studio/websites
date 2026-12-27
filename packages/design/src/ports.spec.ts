import type { AppName } from "./ports";
import { expect, it } from "vitest";
import { developmentPorts, developmentSite } from "./ports";

const names = Object.keys(developmentPorts) as AppName[];

it("gives every app a port that no other app has", () => {
  expect(new Set(names.map(developmentSite)).size).toBe(names.length);
});

it("makes addresses that others can be made from", () => {
  for (const name of names) {
    expect(new URL(developmentSite(name)).origin).toBe(developmentSite(name));
  }
});
