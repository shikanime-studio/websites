import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { cleanup, render } from "vitest-browser-react";
import { StudioTabs } from "./StudioTabs";

const names = ["Merchs", "Events", "Artists", "Characters"];
const tabs = names.map((label) => ({
  value: label.toLowerCase(),
  label,
  content: `All ${label}`,
}));

describe("tabs", () => {
  it("shows the panel of the tab chosen last, and no other", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom(...names),
        fc.array(fc.constantFrom(...names), { maxLength: 6 }),
        async (first, choices) => {
          await cleanup();
          const page = await render(
            <StudioTabs defaultTab={first.toLowerCase()} tabs={tabs} />,
          );
          for (const name of choices) {
            await page.getByRole("tab", { name }).click();
          }

          const last = choices.at(-1) ?? first;
          await expect
            .element(page.getByRole("tab", { name: last, selected: true }))
            .toBeVisible();
          await expect
            .element(page.getByRole("tabpanel"))
            .toHaveTextContent(new RegExp(`^All ${last}$`));
        },
      ),
      { numRuns: 25 },
    );
  });
});
