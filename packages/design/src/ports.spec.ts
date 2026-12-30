import type { AppName, ServiceName } from "./ports";
import { expect, it } from "vitest";
import { developmentPorts, developmentSite, servicePorts } from "./ports";

const names = [
  ...(Object.keys(developmentPorts) as AppName[]),
  ...(Object.keys(servicePorts) as ServiceName[]),
];

it("gives every app and service a port that no other has", () => {
  expect(new Set(names.map(developmentSite)).size).toBe(names.length);
});

it("makes addresses that others can be made from", () => {
  for (const name of names) {
    expect(new URL(developmentSite(name)).origin).toBe(developmentSite(name));
  }
});
