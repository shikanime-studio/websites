import { expect, test } from "@playwright/test";
import {
  goOffline,
  opensOffline,
  saysWhenOffline,
  visit,
} from "@shikanime-studio/config/offline-tests";
import { SampleId, samples } from "../e2e/sample";

opensOffline({
  "/": "Transfert",
  "/guide/get-started": "Get started with Transfert",
  "/legal/privacy": "Privacy",
  "/whats-new": "What's new",
});
saysWhenOffline();

test("a link that was opened still says what is behind it", async ({
  context,
  page,
}) => {
  await visit(page, `/t/${SampleId}`);
  const ready = page.getByRole("heading", {
    name: `${String(samples.length)} files ready`,
  });
  await expect(ready).toBeVisible();
  await goOffline(context);
  await page.reload();
  await expect(ready).toBeVisible();
  // The files are not on the device.
  await expect(
    page
      .getByRole("link", { name: /Download all/ })
      .or(page.getByRole("button", { name: /Download all/ })),
  ).toBeDisabled();
});

test("a link that can't be looked up is not said to be gone", async ({
  context,
  page,
}) => {
  await visit(page);
  await goOffline(context);
  await page.goto(`/t/${SampleId}`);
  await expect(
    page.getByRole("heading", { name: "No answer yet" }),
  ).toBeVisible();
});
