import { expect, test } from "@playwright/test";
import { developmentSite } from "@shikanime-studio/design/ports";
import { Schema } from "effect";
import * as fc from "fast-check";
import { fixture, openFolder } from "../testings/folder";

/** The news of the other apps, in the editor. The test answers as Accounts. */

const [told = { title: "", body: "" }] = await fc.sample(
  fc.record({
    title: fc.stringMatching(/^[A-Z][a-z]{5,9}$/),
    body: fc.stringMatching(/^[A-Z][a-z]{5,9}( [a-z]{3,20}){2,8}$/),
  }),
  { numRuns: 1 },
);
const Call = Schema.Struct({
  id: Schema.Union([Schema.String, Schema.Number]),
  tag: Schema.String,
});
const email = "aiko@example.com";

test.use({ viewport: { width: 320, height: 640 }, hasTouch: true });

test("news of another app rings over the photos, on the narrowest phone", async ({
  page,
}) => {
  let state = "new";
  await page.route("**/api/auth/get-session", (route) =>
    route.fulfill({
      json: {
        user: { id: "1", name: "Aiko Tanaka", email, image: null },
        session: { id: "1", userId: "1" },
      },
    }),
  );
  await page.route(`${developmentSite("accounts")}/rpc/news/`, (route) => {
    const call = Schema.decodeUnknownSync(Call)(route.request().postDataJSON());
    if (call.tag === "readNews") state = "read";
    const news = {
      email,
      muted: [],
      items: [
        {
          id: "1",
          app: "sorties",
          words: { en: told, fr: told, ja: told },
          path: "/sorties/1",
          toldAt: Date.now(),
          state,
        },
      ],
    };
    return route.fulfill({
      headers: {
        "access-control-allow-origin": developmentSite("fade"),
        "access-control-allow-credentials": "true",
      },
      json: [
        {
          _tag: "Exit",
          requestId: call.id,
          exit: {
            _tag: "Success",
            value: call.tag === "getNews" ? news : null,
          },
        },
      ],
    });
  });

  await openFolder(page, [fixture("_DSC0385.JPG")]);
  const bell = page.getByRole("banner").getByRole("button", {
    name: /^Notifications/,
  });
  await expect(bell).toHaveAccessibleName("Notifications: 1");
  // All the keys are there, with the photo editor's own.
  for (const key of await page.getByRole("banner").getByRole("button").all()) {
    await expect(key).toBeInViewport({ ratio: 1 });
  }

  await bell.click();
  const list = page.getByRole("dialog", { name: "Notifications" });
  const item = list.getByRole("link", { name: told.title });
  await expect(item).toContainText(told.body);
  await expect(item).toHaveAttribute(
    "href",
    `${developmentSite("sorties")}/sorties/1`,
  );
  await list.getByRole("button", { name: "Mark all read" }).click();
  await expect(bell).toHaveAccessibleName("Notifications");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
});
