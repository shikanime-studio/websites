import { expect, test } from "@playwright/test";
import { formOf, sentence, write } from "./writing";

/** What people think of an app, told without an account. */

test("a stranger writes about one app, and hears that it arrived", async ({
  page,
}) => {
  await page.goto("/");
  await write(page, await sentence("What a stranger wrote"));
  await page.getByRole("combobox", { name: "What is it about?" }).click();
  await page.getByRole("option", { name: "Fade" }).click();
  // The address says which app, to come here from anywhere.
  await expect(page).toHaveURL("/?about=fade");
  const { box, send, arrived } = formOf(page);
  await expect(box).toHaveAccessibleName("What do you think of Fade?");
  await send.click();
  await expect(arrived).toHaveText("Thank you. It reached us.");
  await expect(box).toHaveValue("");
  await expect(send).toBeDisabled();
});

test("who wants an answer gives a whole email address", async ({ page }) => {
  await page.goto("/?about=sorties");
  await write(page, await sentence("What someone wrote"));
  const { email, send, arrived } = formOf(page);
  await email.fill("someone@");
  await expect(send).toBeDisabled();
  await email.fill("someone@example.com");
  await send.click();
  await expect(arrived).toContainText("we may answer you by email");
});

test("what was written stays when it can't be sent", async ({ page }) => {
  const message = await sentence("What was written");
  await page.route("**/rpc/feedback**", (route) => route.abort());
  await page.goto("/");
  await write(page, message);
  const { box, send, arrived, failed } = formOf(page);
  await send.click();
  await expect(failed).not.toBeEmpty();
  await expect(box).toHaveValue(message);

  await page.unroute("**/rpc/feedback**");
  // The developer tools load late, and take the page down if they can't.
  await page.waitForLoadState("networkidle");
  await page.context().setOffline(true);
  await expect(send).toBeDisabled();
  await page.context().setOffline(false);
  await send.click();
  await expect(arrived).toBeVisible();
});

test("nobody reads what others wrote without signing in", async ({ page }) => {
  await page.goto("/inbox");
  await expect(page.getByRole("main").getByRole("alert")).toHaveText(
    "You are signed out. Sign in, then try again.",
  );
  await expect(page.getByRole("listitem")).toHaveCount(0);
  await page.goto("/");
  await expect(formOf(page).box).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Read what people wrote" }),
  ).toHaveCount(0);
});
