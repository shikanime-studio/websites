import type { Page } from "@playwright/test";
import { expect } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import { whenAlive } from "@shikanime-studio/config/when-alive";
import * as fc from "fast-check";
import { signIn } from "../testings/sign-in";
import { test } from "../testings/without-google";

const handles = fc.stringMatching(/^[a-z0-9]{12}$/);

const field = (page: Page) => page.getByRole("textbox", { name: /^Handle/ });
const save = (page: Page) => page.getByRole("button", { name: "Save handle" });

async function openProfile(page: Page) {
  await page.goto("/settings/profile");
  await whenAlive(page);
  await expect(field(page)).toBeVisible();
}

test("someone chooses a handle, and sees it in their account", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 720 });
  const handle = await generated("The handle", handles);
  await signIn(page);
  await page.goto("/settings");
  await expect(page.getByText("Choose your handle")).toBeVisible();

  await openProfile(page);
  await expect(save(page)).toBeDisabled();
  await field(page).fill(` @${handle.toUpperCase()}`);
  await save(page).click();
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
  await expect(field(page)).toHaveValue(handle);
  await page.reload();
  await expect(field(page)).toHaveValue(handle);
  await page.goto("/settings");
  await expect(page.getByText(handle, { exact: true })).toBeVisible();
});

test("a handle that can't be, or is reserved, is not saved", async ({
  page,
}) => {
  await signIn(page);
  await openProfile(page);
  for (const refused of ["a", "é è", "a.b", "admin", "Sorties"]) {
    await field(page).fill(refused);
    await expect(page.getByRole("alert")).toContainText(
      "This one can't be used.",
    );
    await expect(save(page)).toBeDisabled();
  }
});

test("a handle can't be taken from someone, but can be left", async ({
  page,
  browser,
}) => {
  const [first, second] = await generated(
    "The handles",
    fc.uniqueArray(handles, { minLength: 2, maxLength: 2 }),
  );
  await signIn(page);
  await openProfile(page);
  await field(page).fill(first!);
  await save(page).click();
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();

  const context = await browser.newContext();
  await context.route("https://accounts.google.com/**", (route) =>
    route.abort(),
  );
  const other = await context.newPage();
  await signIn(other);
  await openProfile(other);
  await field(other).fill(first!);
  await save(other).click();
  await expect(other.getByText("This handle is taken.")).toBeVisible();

  await field(page).fill(second!);
  await expect(
    page.getByText("Someone else can take your old handle"),
  ).toBeVisible();
  await save(page).click();
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
  await save(other).click();
  await expect(other.getByText("Saved", { exact: true })).toBeVisible();
  await context.close();
});
