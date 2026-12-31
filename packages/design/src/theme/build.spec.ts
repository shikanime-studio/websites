import { describe, expect, it } from "vitest";
import { themeModule, themeSheet } from "./build";
import { studioTheme } from "./studio";

// `pnpm build:theme` runs this file to write them again.
describe("built theme", () => {
  it("has the style sheet that `studio.ts` asks for", async () => {
    await expect(themeSheet(studioTheme)).toMatchFileSnapshot("./studio.css");
  });

  it("has the module that `studio.ts` asks for", async () => {
    await expect(themeModule(studioTheme)).toMatchFileSnapshot("./studio.js");
  });
});
