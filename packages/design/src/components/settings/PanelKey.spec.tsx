import * as fc from "fast-check";
import { describe, it } from "vitest";
import { cleanup, render } from "vitest-browser-react";
import { page } from "vitest/browser";
import { expectNameAfterPanel } from "../../testings/panel";
import { PanelKey } from "./PanelKey";

const label = fc.stringMatching(/^[A-Z][a-z]{2,20}$/);

describe("a key of the header that opens a panel", () => {
  it("says its name once Escape has closed the panel and given it the focus", async () => {
    await fc.assert(
      fc.asyncProperty(label, async (name) => {
        await cleanup();
        await render(
          <PanelKey icon="i" id="panel" label={name}>
            <button type="button">Choice</button>
          </PanelKey>,
        );
        await expectNameAfterPanel(
          page.getByRole("button", { name }),
          page.getByText("Choice"),
          name,
        );
      }),
      { numRuns: 5, endOnFailure: true },
    );
  });
});
