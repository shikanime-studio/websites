import { languages } from "@shikanime-studio/design/i18n";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { plugins } from "../lib/plugins/plugins";
import { useModuleWords } from "./module-words";
import { hookIn } from "./testing";

const [en, , ja] = languages.map(({ code }) => hookIn(code, useModuleWords));

describe("useModuleWords", () => {
  it("names each module of Fade in Japanese", async () => {
    await fc.assert(
      fc.property(fc.constantFrom(...plugins), (plugin) => {
        expect(en!.label(plugin)).toBe(plugin.label);
        expect(ja!.label(plugin)).toMatch(/[\u3040-\u30FF\u4E00-\u9FFF]/);
      }),
    );
  });

  it("lets a module without translations name itself", () => {
    const light = plugins.find(({ id }) => id === "light")!;
    const own = { ...light, id: "glow", label: "Glow", hint: "It glows." };
    expect(ja!.label(own)).toBe("Glow");
    expect(ja!.hint(own)).toBe("It glows.");
    expect(ja!.param(own, "exposure")).toBe("Exposure");
  });
});
