import type { Browser } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import * as fc from "fast-check";
import { openShoot, person, plan, whenAlive } from "./people";

/** What someone reads when Sorties can't do what they ask. */

const word = fc.stringMatching(/^[A-Z][a-z]{2,9}$/);
const people = fc.uniqueArray(word, { minLength: 2, maxLength: 2 });

/** Someone on the page of a shoot of theirs. */
async function runsShoot(browser: Browser, name: string) {
  const runs = await person(browser, name);
  await plan(runs, { kind: "Shoot", title: await generated("Title", word) });
  await openShoot(runs.page);
  return runs;
}

test("a sortie of someone else says that it is", async ({ browser }) => {
  const [host, other] = await generated("Who", people);
  const runs = await runsShoot(browser, host!);
  const looks = await person(browser, other!);
  await looks.page.goto(new URL(runs.page.url()).pathname);
  await expect(looks.page.getByRole("alert")).toHaveText(
    "This sortie is gone, or it belongs to another account.",
  );
});

test("a link that can't be one says what can", async ({ browser }) => {
  const [name] = await generated("Who", people);
  const { page } = await person(browser, name!);
  await page.goto("/profile");
  await whenAlive(page);
  await page.getByRole("button", { name: "Add link" }).click();
  // One without a name is left out, so this has both.
  await page.getByRole("textbox", { name: "Label" }).fill(name!);
  await page.getByRole("textbox", { name: "URL" }).fill(name!);
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(
    page.getByText("each with a full address, such as").first(),
  ).toBeVisible();
});

test("a link that was not made says why, and can be made again", async ({
  browser,
}) => {
  const [name] = await generated("Who", people);
  const { page } = await runsShoot(browser, name!);
  const create = page.getByRole("button", { name: "Create link" });
  // The page asks for the sortie the same way, so that comes first.
  await expect(create).toBeVisible();
  await page.route("**/rpc/", (route) => route.abort());
  await create.click();
  await expect(
    page.getByText("The server did not answer").first(),
  ).toBeVisible();
  await page.unroute("**/rpc/");
  await create.click();
  await expect(page.getByText(/^\/s\/[0-9a-f]+\?invite=/)).toBeVisible();
});
