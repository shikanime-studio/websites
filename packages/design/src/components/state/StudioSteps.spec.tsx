import type { StudioStep } from "./StudioSteps";
import * as fc from "fast-check";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { StudioSteps } from "./StudioSteps";

const states: readonly StudioStep["state"][] = ["done", "current", "upcoming"];
const words = fc.stringMatching(/^\w[\w ]{0,30}$/);
const steps = fc.uniqueArray(
  fc.record({ key: words, label: words, state: fc.constantFrom(...states) }),
  { maxLength: 8, selector: ({ key }) => key },
);

describe("the steps", () => {
  it("say which one is under way, also to who can't see their colors", async () => {
    await fc.assert(
      fc.property(words, steps, (label, given) => {
        const html = renderToStaticMarkup(
          <StudioSteps label={label} steps={given} />,
        );
        const items = Array.from(html.matchAll(/<li.*?<\/li>/g), ([item]) => ({
          label: />([^<>]+)</.exec(item)?.[1],
          isCurrent: item.includes('aria-current="step"'),
        }));
        expect(html).toContain(`aria-label="${label}"`);
        expect(items).toEqual(
          given.map((step) => ({
            label: step.label,
            isCurrent: step.state === "current",
          })),
        );
      }),
    );
  });
});
