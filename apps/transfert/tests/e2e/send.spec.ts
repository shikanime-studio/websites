import { expect, test } from "@playwright/test";
import {
  chooseInNavbar,
  openSettings,
} from "@shikanime-studio/config/settings-page";
import { SampleId, samples } from "./sample";
import { getLink, openSending } from "./sending";

/**
 * Sending files. Signing in takes the accounts app, so the answers of the API
 * are made up here.
 */
test("chosen files can be looked at while and after they are sent", async ({
  page,
}) => {
  await page.route("**/api/auth/get-session", (route) =>
    route.fulfill({
      json: {
        session: { id: "s" },
        user: { id: "a", name: "A", email: "a@example.com", image: null },
      },
    }),
  );
  await page.route("**/api/transfers", (route) =>
    route.fulfill({
      json:
        route.request().method() === "POST"
          ? { url: `/t/${SampleId}`, arrived: [] }
          : [],
    }),
  );
  let send = () => {};
  const isSent = new Promise<void>((resolve) => {
    send = resolve;
  });
  await page.route("**/api/t/**", async (route) => {
    await isSent;
    await route.fulfill({ body: "stored" });
  });

  await openSending(page);
  await page.locator('input[type="file"]').setInputFiles([...samples]);

  // Nothing goes before they say so.
  await expect(page.getByText(/^5 files · /)).toBeVisible();
  await getLink(page).click();
  await expect(page.getByText("Uploading 5 files")).toBeVisible();
  await expect(page.getByRole("progressbar")).toBeVisible();
  // The upload goes on in another theme, and while the settings are open.
  await chooseInNavbar(page, "Dark");
  await openSettings(page);
  await page.goBack();
  await expect(page.getByText("Uploading 5 files")).toBeVisible();
  const previews = page.getByRole("list", { name: "Files" });
  await expect(previews.getByRole("listitem")).toHaveCount(5);
  // The photo and the one in the RAF are drawn, both from this device.
  await expect
    .poll(() =>
      previews
        .locator("img")
        .evaluateAll((all) =>
          all.map(
            (image) =>
              (image as HTMLImageElement).src.startsWith("blob:") &&
              (image as HTMLImageElement).naturalWidth > 0,
          ),
        ),
    )
    .toEqual([true, true]);

  await page.getByRole("button", { name: "Preview photo.RAF" }).click();
  await expect(page.getByRole("img", { name: "photo.RAF" })).toBeVisible();
  await page.keyboard.press("Escape");

  send();
  await expect(page.getByText("Link ready")).toBeVisible();
  await expect(previews.getByRole("listitem")).toHaveCount(5);
  await page.getByRole("button", { name: "Send another" }).click();
  await expect(previews).toHaveCount(0);
});
