import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { cleanup, render } from "vitest-browser-react";
import { page, userEvent } from "vitest/browser";
import { PanelKey } from "./PanelKey";

const label = fc.stringMatching(/^[A-Z][a-z]{2,20}$/);

const showKey = async (name: string) => {
  await cleanup();
  await render(
    <PanelKey icon="i" id="panel" label={name}>
      <button type="button">Choice</button>
    </PanelKey>,
  );
  return page.getByRole("button", { name });
};

describe("a key of the header that opens a panel", () => {
  it("says its name once Escape has closed the panel and given it the focus", async () => {
    await fc.assert(
      fc.asyncProperty(label, async (name) => {
        const key = await showKey(name);
        const choice = page.getByText("Choice");
        const bubble = page.getByRole("tooltip");
        await userEvent.tab();
        await userEvent.keyboard("{Enter}");
        await userEvent.tab();
        await expect.element(choice).toHaveFocus();
        // While it shows, Escape is for the bubble alone.
        await expect.element(bubble).not.toBeInTheDocument();

        // An error that nobody catches, as of two popovers at once, fails this.
        await userEvent.keyboard("{Escape}");
        await expect.element(choice).not.toBeVisible();
        await expect.element(key).toHaveFocus();
        await expect.element(bubble).toHaveTextContent(name);
      }),
      { numRuns: 5, endOnFailure: true },
    );
  });
});
