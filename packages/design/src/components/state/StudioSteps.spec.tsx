import type { StudioStep } from "./StudioSteps";
import * as fc from "fast-check";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { cleanup, render } from "vitest-browser-react";
import { page } from "vitest/browser";
import "../../parts.css";
import { StudioSteps } from "./StudioSteps";

const states: readonly StudioStep["state"][] = ["done", "current", "upcoming"];
const words = fc.stringMatching(/^\w[\w ]{0,30}$/);
const steps = fc.uniqueArray(
  fc.record({ key: words, label: words, state: fc.constantFrom(...states) }),
  { maxLength: 8, selector: ({ key }) => key },
);
const longSteps = fc.uniqueArray(
  fc.record({ key: words, label: words, state: fc.constantFrom(...states) }),
  { minLength: 61, maxLength: 100, selector: ({ key }) => key },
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
  it("draws only the first rows of a long list", async () => {
    await fc.assert(
      fc.property(longSteps, (given) => {
        const html = renderToStaticMarkup(
          <StudioSteps label="Progress" steps={given} />,
        );
        const items = Array.from(html.matchAll(/<li.*?<\/li>/g), ([item]) => item);
        expect(items).toHaveLength(60);
        expect(html).toContain(`aria-setsize="${given.length}"`);
        expect(items.at(-1)).toContain('aria-posinset="60"');
      }),
      { numRuns: 10 },
    );
  });
  it("draws only what is in sight when mounted", async () => {
    page.viewport(500, 400);
    const given = Array.from({ length: 100 }, (_, index) => ({
      key: String(index),
      label: `Step ${index}`,
      state: "upcoming" as const,
    }));
    await render(<StudioSteps label="Progress" steps={given} />);
    await expect
      .element(page.getByText("Step 99", { exact: true }))
      .not.toBeInTheDocument();
    const list = page.getByRole("list", { name: "Progress" }).element();
    expect(list.querySelectorAll("li").length).toBeLessThan(given.length);
    await cleanup();
  });
});
