// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import * as fc from "fast-check";
import { afterEach, describe, expect, it } from "vitest";
import { StudioTabs } from "./StudioTabs";

const names = ["Merchs", "Events", "Artists", "Characters"];
const tabs = names.map((label) => ({
  value: label.toLowerCase(),
  label,
  content: `All ${label}`,
}));

afterEach(cleanup);

describe("tabs", () => {
  it("shows the panel of the tab chosen last, and no other", async () => {
    await fc.assert(
      fc.property(
        fc.constantFrom(...names),
        fc.array(fc.constantFrom(...names), { maxLength: 6 }),
        (first, choices) => {
          render(<StudioTabs defaultTab={first.toLowerCase()} tabs={tabs} />);
          for (const name of choices) {
            fireEvent.click(screen.getByRole("tab", { name }));
          }

          const last = choices.at(-1) ?? first;
          expect(
            screen.getByRole("tab", { name: last, selected: true }),
          ).toBeDefined();
          expect(screen.getByRole("tabpanel").textContent).toBe(`All ${last}`);
          cleanup();
        },
      ),
      { numRuns: 25 },
    );
  });
});
