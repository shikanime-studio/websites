import { useAtomSet } from "@effect/atom-react";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { cleanup, render } from "vitest-browser-react";
import { page } from "vitest/browser";
import {
  type AssistantState,
  assistantStateAtom,
  NoAssistant,
} from "../../assistant/assistant-state";
import { AssistantSettings } from "./AssistantSettings";

/** The settings, with a button that stands in for what happens to the room. */
function Settings({ site, state }: { site: string; state: AssistantState }) {
  const setState = useAtomSet(assistantStateAtom);
  return (
    <>
      <button type="button" onClick={() => setState(state)}>
        Later
      </button>
      <AssistantSettings nameOfTool={(tool) => tool} site={site} />
    </>
  );
}

const reach = page.getByRole("switch");
const room: AssistantState = { ...NoAssistant, connected: new Set(["room"]) };

describe("the settings for assistants", () => {
  it("show the address of the app, whichever it is", async () => {
    await fc.assert(
      fc.asyncProperty(fc.domain(), async (domain) => {
        await cleanup();
        await render(<Settings site={`https://${domain}`} state={room} />);
        await expect
          .element(page.getByText(`https://${domain}/mcp`, { exact: true }))
          .toBeVisible();
      }),
      { numRuns: 5, endOnFailure: true },
    );
  });

  it("say whether an assistant elsewhere can reach the app, and what one asked", async () => {
    const last = { tool: "view_photo", input: {}, by: "Claude" };
    await render(
      <Settings site="https://fade.test" state={{ ...room, last }} />,
    );
    await expect.element(reach).not.toBeChecked();
    await reach.click();
    await expect.element(reach).toBeChecked();
    await page.getByRole("button", { name: "Later" }).click();
    await expect.element(page.getByText(/Claude.*view_photo/)).toBeVisible();
    await reach.click();
    await expect.element(reach).not.toBeChecked();
  });
});
