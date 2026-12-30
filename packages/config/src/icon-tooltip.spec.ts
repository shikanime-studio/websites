import { Linter } from "eslint";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { iconTooltip } from "./icon-tooltip";

const linter = new Linter();
const isRefused = (code: string) =>
  linter.verify(code, {
    languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
    plugins: { studio: { rules: { "icon-tooltip": iconTooltip } } },
    rules: { "studio/icon-tooltip": "error" },
  }).length > 0;

/** Props that say nothing about the icon or its tooltip. */
const others = fc.subarray(["label", "size", "variant", "onClick"]);

describe("the lint rule for icons", () => {
  it("refuses a key with an icon alone and no tooltip, whatever else it has", async () => {
    await fc.assert(
      fc.property(
        fc.constantFrom(
          "IconButton",
          "Button",
          "ToggleButton",
          "StudioIconButton",
        ),
        others,
        fc.boolean(),
        fc.boolean(),
        (element, props, isIconOnly, hasTooltip) => {
          const all = [
            ...props,
            ...(isIconOnly ? ["isIconOnly"] : []),
            ...(hasTooltip ? ["tooltip"] : []),
          ].map((name) => `${name}={x}`);
          const isIcon = element === "IconButton" || isIconOnly;
          expect(isRefused(`<${element} ${all.join(" ")} />`)).toBe(
            element !== "StudioIconButton" && isIcon && !hasTooltip,
          );
        },
      ),
    );
  });

  it("looks at the key of a menu too", async () => {
    await fc.assert(
      fc.property(
        others,
        fc.boolean(),
        fc.boolean(),
        (props, isIconOnly, hasTooltip) => {
          const all = [
            ...props,
            ...(isIconOnly ? ["isIconOnly"] : []),
            ...(hasTooltip ? ["tooltip"] : []),
          ].map((name) => `${name}: x`);
          expect(isRefused(`(<Menu button={{ ${all.join(", ")} }} />)`)).toBe(
            isIconOnly && !hasTooltip,
          );
        },
      ),
    );
  });
});
