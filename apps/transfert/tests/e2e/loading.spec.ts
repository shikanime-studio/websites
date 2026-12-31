import { expect, test } from "@playwright/test";
import { expectSteady } from "@shikanime-studio/config/steady-page";
import { DriveOwner, signIn } from "./people";
import { SampleId } from "./sample";

/** What is on the screen while the server takes its time. */

test("a link shows its outline until its files are known", async ({ page }) => {
  let letGo = () => {};
  const isLetGo = new Promise<void>((resolve) => {
    letGo = resolve;
  });
  await page.route("**/rpc/", async (route) => {
    await isLetGo;
    await route.continue();
  });
  await page.goto(`/t/${SampleId}`);
  const loading = page.getByRole("status", { name: "Loading" });
  await expect(loading).toBeVisible();

  letGo();
  await expect(page.getByText("5 files ready")).toBeVisible();
  await expect(loading).toHaveCount(0);
});

test.describe("before the page runs", () => {
  test.use({ javaScriptEnabled: false });

  for (const path of [`/t/${SampleId}`, "/r/anyrequest", "/boites"]) {
    test(`${path} waits, and tells of no failure`, async ({ page }) => {
      await page.goto(path);
      const main = page.getByRole("main");
      await expect(main.getByRole("status")).toBeVisible();
      await expect(main).not.toContainText(/no answer|did not answer/i);
    });
  }
});

test("the pages of who is signed in stay where they are while they load", async ({
  page,
}) => {
  await signIn(page, DriveOwner);
  await expectSteady(page, ["/", "/drive", "/settings", `/t/${SampleId}`]);
});
