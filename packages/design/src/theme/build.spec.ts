import { describe, it } from "vitest";
import { expectBuilt } from "../testings/built-file";
import { themeModule, themeSheet } from "./build";
import { studioTheme } from "./studio";

// `pnpm build:theme` runs this file to write them again. Then run `nix fmt`.
describe("built theme", () => {
  it("has the style sheet that `studio.ts` asks for", async () => {
    await expectBuilt(
      themeSheet(studioTheme),
      new URL("studio.css", import.meta.url),
    );
  });

  it("has the module that `studio.ts` asks for", async () => {
    await expectBuilt(
      themeModule(studioTheme),
      new URL("studio.js", import.meta.url),
    );
  });
});
