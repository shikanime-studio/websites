import type { Duration } from "effect";
import type { ActionState } from "../../action/sign";
import astryx from "@astryxdesign/core/astryx.css?raw";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { cleanup, render } from "vitest-browser-react";
import parts from "../../parts.css?raw";
import { StudioActionButton } from "./StudioActionButton";

const words = fc.stringMatching(/^[a-z]{1,12}( [a-z]{1,12})?$/);
const ends = fc.constantFrom("done", "failed");
const long = "1 hour";

const shown = (label: string, state: ActionState, stays: Duration.Input) => (
  <>
    <style>{astryx + parts}</style>
    <StudioActionButton label={label} signStays={stays} state={state} />
  </>
);

describe("a button whose action takes time", () => {
  it("keeps its size and its name, however the action goes", async () => {
    await fc.assert(
      fc.asyncProperty(words, ends, async (label, how) => {
        await cleanup();
        const page = await render(shown(label, "rest", long));
        const button = page.getByRole("button", { name: label, exact: true });
        const { width, height } = button.element().getBoundingClientRect();
        for (const state of ["doing", how, "rest"] as const) {
          await page.rerender(shown(label, state, long));
          await expect.element(button).toBeInTheDocument();
          const now = button.element().getBoundingClientRect();
          expect([now.width, now.height]).toEqual([width, height]);
        }
      }),
      { numRuns: 20 },
    );
  });

  it("can't be pressed while it goes on, and can as soon as it ended", async () => {
    await fc.assert(
      fc.asyncProperty(words, ends, async (label, how) => {
        await cleanup();
        const page = await render(shown(label, "doing", long));
        const button = page.getByRole("button", { name: label, exact: true });
        await expect.element(button).toBeDisabled();
        await page.rerender(shown(label, how, long));
        await expect.element(button).toBeEnabled();
        await expect.element(button).toHaveAttribute("data-end", how);
        // Why it failed is said by the app.
        expect(page.container.textContent.includes("Done")).toBe(
          how === "done",
        );
      }),
      { numRuns: 20 },
    );
  });

  it("has its words again after a moment", async () => {
    await fc.assert(
      fc.asyncProperty(words, ends, async (label, how) => {
        await cleanup();
        const page = await render(shown(label, "doing", 10));
        await page.rerender(shown(label, how, 10));
        const button = page.getByRole("button", { name: label, exact: true });
        await expect.element(button).not.toHaveAttribute("data-end");
      }),
      { numRuns: 10 },
    );
  });
});
