import { expect } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import * as fc from "fast-check";
import { NAME, signIn } from "../testings/sign-in";
import { test } from "../testings/without-google";

const names = fc.stringMatching(/^[A-Z][a-z]{3,10}$/);

/** What each answer of the server is told as. Nobody is told "failed" alone. */
const answers = [
  [401, "You are signed out. Sign in, then try again."],
  [403, "You are not allowed to do this."],
  [429, "That was too much at once. Wait a minute, then try again."],
  [500, "Something went wrong on our side. It is not your doing."],
] as const;

test("a name that is not saved says why, and is saved once it can be", async ({
  page,
}) => {
  const name = await generated("name", names);
  await signIn(page);
  await page.goto("/settings/profile");
  const field = page.getByLabel("Display name");
  await expect(field).toHaveValue(NAME);
  await field.fill(name);
  const save = page.getByRole("button", { name: "Save name" });
  const alert = page.getByRole("alert");

  for (const [status, words] of answers) {
    await page.route("**/api/auth/update-user", (route) =>
      route.fulfill({ status, json: {} }),
    );
    await save.click();
    await expect(alert.getByText(words)).toBeVisible();
    await page.unroute("**/api/auth/update-user");
  }

  await page.route("**/api/auth/update-user", (route) => route.abort());
  await save.click();
  await expect(alert.getByText("The server did not answer.")).toBeVisible();
  await page.unroute("**/api/auth/update-user");

  await save.click();
  await expect(page.getByText("Saved")).toBeVisible();
  await expect(field).toHaveValue(name);
});
