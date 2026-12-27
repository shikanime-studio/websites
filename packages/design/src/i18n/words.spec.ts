import { describe, expect, it } from "vitest";
import { studioApps, studioSite } from "../apps";
import { catalogFaults } from "./faults";
import { studioWords } from "./words";

describe("the words of the shared parts", () => {
  it("are whole in every language", () => {
    expect(catalogFaults(studioWords)).toEqual([]);
  });

  it("say what each app is for, as the list of apps does", () => {
    for (const { name, purpose } of [studioSite, ...studioApps]) {
      expect(studioWords.en).toHaveProperty([`purpose.${name}`], purpose);
    }
  });
});
