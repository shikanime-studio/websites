import { describe, expect, it } from "vitest";
import { studioApps, studioDiscord, studioSite } from "./apps";

const places = [studioSite, ...studioApps];

it("invites to a server on Discord", () => {
  expect(studioDiscord).toMatch(/^https:\/\/discord\.gg\/[\w-]+$/);
});

describe("the studio's apps", () => {
  it("gives every place its own name and address", () => {
    expect(new Set(places.map(({ name }) => name)).size).toBe(places.length);
    expect(new Set(places.map(({ href }) => href)).size).toBe(places.length);
  });

  it("stays on the studio's domain, over HTTPS", () => {
    for (const { href } of places) {
      const { protocol, hostname, origin } = new URL(href);
      expect(protocol).toBe("https:");
      expect(hostname).toMatch(/^(?:[a-z]+\.)?shikanime\.studio$/);
      expect(origin).toBe(href);
    }
  });
});
