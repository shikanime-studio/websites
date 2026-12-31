import { expectNameAfterPanel } from "@shikanime-studio/design/testings/panel";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { cleanup, render } from "vitest-browser-react";
import { page } from "vitest/browser";
import { useNewsPlace } from "../../news/use-news-place";
import { NewsPopover } from "./NewsPopover";

/** The bell of a page that may learn later who is signed in. */
function Bell({ unread = 0, user }: { unread?: number; user?: string }) {
  const place = useNewsPlace();
  return (
    <NewsPopover key={user} place={place} unread={unread}>
      <button type="button">Read all</button>
    </NewsPopover>
  );
}

const bell = page.getByRole("button", { name: /^Notifications/ });
const news = page.getByText("Read all");

describe("the bell", () => {
  it("says its name once Escape has closed the news, however many are new", async () => {
    await fc.assert(
      fc.asyncProperty(fc.nat({ max: 200 }), async (unread) => {
        await cleanup();
        await render(<Bell unread={unread} />);
        await expectNameAfterPanel(bell, news, "Notifications");
      }),
      { numRuns: 5, endOnFailure: true },
    );
  });

  it("keeps the news as they were, open or closed, once it is known who is signed in", async () => {
    const { rerender } = await render(<Bell />);
    await bell.click();
    await rerender(<Bell user="someone" />);
    await expect.element(news).toBeVisible();
    await bell.click();
    await rerender(<Bell user="someone else" />);
    await expect.element(news).not.toBeVisible();
  });
});
