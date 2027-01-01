import type { Browser } from "@playwright/test";
import { Buffer } from "node:buffer";
import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import { ownBrowser } from "@shikanime-studio/config/own-browser";
import { whenAlive } from "@shikanime-studio/config/when-alive";
import * as fc from "fast-check";

/** An artist shows what they make, and others find it, report it and buy it. */

/** Someone with an account. It is made with a password in development only. */
async function person(browser: Browser, name: string) {
  const { baseURL = "" } = test.info().project.use;
  const context = await ownBrowser(browser);
  const answer = await context.request.post("/api/auth/sign-up/email", {
    headers: { origin: baseURL },
    data: {
      ...{ name, email: `${randomUUID()}@example.com` },
      password: "a-password-for-tests",
    },
  });
  expect(answer.status()).toBe(200);
  return context.newPage();
}

/** A picture with nothing on it. */
const picture = {
  name: "picture.png",
  mimeType: "image/png",
  buffer: Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
    "base64",
  ),
};

const word = fc.stringMatching(/^[A-Z][a-z]{4,12}$/);

test("who is not signed in is told what for", async ({ page }) => {
  await page.goto("/explore");
  await whenAlive(page);
  await page.getByRole("link", { name: "Add your merch" }).click();
  await expect(page).toHaveURL("/your-merch");
  await expect(page.getByText("Sign in to show what you make.")).toBeVisible();
});

test("an artist publishes an item, changes it, and deletes it", async ({
  browser,
}) => {
  test.slow();
  const [artist, title] = await generated(
    "The artist and the item",
    fc.tuple(word, word),
  );
  const page = await person(browser, artist);
  await page.goto("/your-merch");
  await whenAlive(page);

  // Who they are comes first, with the name of their account.
  await expect(page.getByLabel("Name of the artist or circle")).toHaveValue(
    artist,
  );
  await page.getByRole("button", { name: "Save" }).click();

  await page.getByRole("button", { name: "Add an item" }).click();
  const form = page.getByRole("dialog", { name: "Add an item" });
  await form.getByLabel("Name").fill(title);
  await form.locator('input[type="file"]').setInputFiles([picture, picture]);
  await expect(form.getByRole("img")).toHaveCount(2);
  await form.getByRole("button", { name: "Remove picture 1" }).click();
  await expect(form.getByRole("img")).toHaveCount(1);
  await form.getByRole("combobox", { name: "Kind" }).click();
  await page.getByRole("option", { name: "Prints" }).click();
  await form.getByLabel("Price").fill("12.5");
  await form.getByLabel("Where to buy it").fill("not an address");
  await form.getByRole("button", { name: "Publish" }).click();
  await expect(
    form.getByText("This is not an address of a page."),
  ).toBeVisible();
  await form.getByLabel("Where to buy it").fill("shop.example.com/print");
  await form.getByRole("button", { name: "Publish" }).click();
  await expect(form).toBeHidden();

  // Someone else finds it, with the way to the shop.
  const visitor = await person(browser, "Visitor");
  await visitor.goto("/explore?category=prints");
  await whenAlive(visitor);
  await visitor.getByRole("link", { name: title, exact: true }).last().click();
  await expect(visitor.getByRole("heading", { level: 1 })).toHaveText(title);
  await expect(visitor.getByText("€12.50")).toBeVisible();
  await expect(
    visitor.getByRole("link", { name: "Buy on shop.example.com" }),
  ).toHaveAttribute("href", "https://shop.example.com/print");
  const shown = visitor.getByRole("main").getByRole("img", { name: title });
  await expect(shown.first()).toHaveJSProperty("naturalWidth", 1);

  // They tell the studio what is wrong with it.
  await visitor.getByRole("button", { name: "Report" }).click();
  await visitor.getByLabel("What is wrong?").fill("It is a copy.");
  await visitor.getByRole("button", { name: "Send" }).click();
  await expect(visitor.getByText("Thank you.").first()).toBeVisible();

  // It sells out, then it goes.
  await page.getByRole("button", { name: `Edit ${title}` }).click();
  const change = page.getByRole("dialog", { name: "Edit the item" });
  await change.getByRole("switch", { name: "Available" }).click();
  await change.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Sold out")).toBeVisible();
  await page.getByRole("button", { name: `Delete ${title}` }).click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.getByText(title)).toHaveCount(0);
  const gone = await visitor.reload();
  expect(gone?.status()).toBe(404);
});

test("only an admin sees what was reported", async ({ browser }) => {
  const page = await person(browser, "Visitor");
  await page.goto("/reports");
  // Accounts is not there to say that they are one.
  await expect(page.getByText("Accounts did not answer.")).toBeVisible({
    timeout: 20_000,
  });
});
