import { expect } from "@playwright/test";
import { signIn } from "../testings/sign-in";
import { test } from "../testings/without-google";

test("someone chooses whether others find them by name", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page);
  await page.goto("/settings/profile");
  const found = page.getByRole("switch", {
    name: "Let people find me by my name",
  });

  // Nobody is found before they agree to it.
  await expect(found).not.toBeChecked();
  await expect(
    page.getByText("Whoever invites you gets your email address."),
  ).toBeVisible();

  for (const findable of [true, false]) {
    await found.click();
    await expect(found).toBeChecked({ checked: findable });
    await page.reload();
    await expect(found).toBeChecked({ checked: findable });
  }
});
