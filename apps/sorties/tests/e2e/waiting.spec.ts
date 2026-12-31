import { expect, test } from "@playwright/test";
import { whenAlive } from "@shikanime-studio/config/when-alive";
import { person } from "../testings/people";

/** What the page asks of the server. */
const calls = ({ pathname }: URL) => /^\/rpc\/?$/.test(pathname);

test("a sortie is made once, even when the answer to it gets lost", async ({
  browser,
}) => {
  const { page } = await person(browser, "Rin");
  const title = `Aquarium ${String(Date.now())}`;
  await page.goto("/");
  await whenAlive(page);
  await page.getByLabel("Title").fill(title);

  // The server gets the sortie, and its answer never arrives.
  await page.route(calls, async (route) => {
    const isCreating = route.request().postData()?.includes("createSortie");
    if (isCreating) {
      await route.fetch();
      await route.abort();
    } else await route.continue();
  });
  await page.getByRole("button", { name: "Get the link" }).click();
  const waiting = page.getByText("Waiting to be sent");
  await expect(waiting).toBeVisible();

  // Closing the page calls off what is on its way.
  await page.unrouteAll({ behavior: "wait" });
  await page.reload();
  await expect(page.getByRole("link", { name: title })).toHaveCount(1);
  await expect(waiting).toHaveCount(0);
});

test("a sortie made before the page knows who is there is theirs", async ({
  browser,
}) => {
  const { page } = await person(browser, "Mio");
  const title = `Harbor ${String(Date.now())}`;
  let answer = () => {};
  const isAnswered = new Promise<void>((resolve) => {
    answer = resolve;
  });
  await page.route("**/api/auth/get-session*", async (route) => {
    await isAnswered;
    await route.continue();
  });
  await page.goto("/");
  await whenAlive(page);
  await page.getByLabel("Title").fill(title);
  await page.getByRole("button", { name: "Get the link" }).click();
  answer();
  await page.waitForURL(/\/s\//);
  await expect(page.getByRole("heading", { name: title })).toBeVisible();
});

test("signing out asks before changes that were not sent are lost", async ({
  browser,
}) => {
  const { page, name } = await person(browser, "Sora");
  const title = `Museum ${String(Date.now())}`;
  await page.goto("/");
  await whenAlive(page);
  await page.route(calls, (route) => route.abort());
  await page.getByLabel("Title").fill(title);
  await page.getByRole("button", { name: "Get the link" }).click();
  const made = page.getByRole("listitem").filter({ hasText: title });
  await expect(made).toBeVisible();

  const signOut = async () => {
    await page.getByRole("button", { name }).click();
    await page.getByRole("menuitem", { name: "Sign out" }).click();
  };
  const asked = page.getByRole("alertdialog");
  await signOut();
  await asked.getByRole("button", { name: "Cancel" }).click();
  await expect(made).toBeVisible();
  await signOut();
  await asked.getByRole("button", { name: "Sign out" }).click();
  await expect(
    page.getByRole("heading", { name: "A date everyone has free." }),
  ).toBeVisible();
});
