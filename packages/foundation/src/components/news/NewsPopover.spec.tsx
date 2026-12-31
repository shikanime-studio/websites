import { expectNameAfterPanel } from "@shikanime-studio/design/testings/panel";
import * as fc from "fast-check";
import { describe, it } from "vitest";
import { cleanup, render } from "vitest-browser-react";
import { page } from "vitest/browser";
import { NewsPopover } from "./NewsPopover";

describe("the bell", () => {
  it("says its name once Escape has closed the news, however many are new", async () => {
    await fc.assert(
      fc.asyncProperty(fc.nat({ max: 200 }), async (unread) => {
        await cleanup();
        await render(
          <NewsPopover unread={unread}>
            <button type="button">Read all</button>
          </NewsPopover>,
        );
        await expectNameAfterPanel(
          page.getByRole("button", { name: /^Notifications/ }),
          page.getByText("Read all"),
          "Notifications",
        );
      }),
      { numRuns: 5, endOnFailure: true },
    );
  });
});
