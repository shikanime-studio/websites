import type { Assistant } from "@shikanime-studio/companion/testings/assistant";
import { expect, test } from "@playwright/test";
import { startAssistant } from "@shikanime-studio/companion/testings/assistant";
import {
  connectAssistant,
  takeAccessBack,
} from "@shikanime-studio/config/connected-assistant";
import { generated } from "@shikanime-studio/config/generated";
import { Schema } from "effect";
import * as fc from "fast-check";
import { dayFromNow, person, plan } from "../testings/people";

/** An assistant that plans with someone, through their own tab of Sorties. */

// Several pages, one after the other, that a new server first compiles.
test.describe.configure({ timeout: 90_000 });

let assistant: Assistant;
test.beforeAll(async () => {
  assistant = await startAssistant("sorties");
});
test.afterAll(() => assistant.stop());

const words = fc.stringMatching(/^[A-Z][a-zéàü]{2,9} [a-z]{3,9}$/);
const readMade = Schema.decodeUnknownSync(
  Schema.Struct({ id: Schema.String, page: Schema.String }),
);

test("an assistant starts a sortie and fills it in, once it may", async ({
  browser,
}) => {
  const [title, other, place, own] = await generated(
    "what is planned",
    fc.uniqueArray(words, { minLength: 4, maxLength: 4 }),
  );
  const someone = await person(browser, "Ada");
  await plan(someone, { title: own!, guests: "yuki@example.com" });
  const { page } = someone;

  const away = await assistant.call("list_sorties");
  expect(away.isError).toBe(true);
  await connectAssistant(page, assistant, { may: "Look only" });
  const list = await assistant.call("list_sorties");
  expect(list.structuredContent).toMatchObject({ sorties: [{ title: own }] });
  // Whom someone invited is not the assistant's business.
  expect(JSON.stringify(list)).not.toContain("yuki@example.com");

  const asked = { title, place, firstDay: dayFromNow(9), days: 3 };
  const denied = await assistant.call("create_sortie", asked);
  expect(denied.isError).toBe(true);
  expect(denied.content[0]?.text).toContain("Look and edit");

  await page.getByRole("radio", { name: "Look and edit" }).click();
  const made = await assistant.call("create_sortie", asked);
  const { id, page: address } = readMade(made.structuredContent);
  await page.goto(address);
  await expect(
    page.getByRole("heading", { level: 1, name: title! }),
  ).toBeVisible();
  await expect(page.getByText(place!).first()).toBeVisible();

  // What it changes shows on the page that is open.
  await expect(
    page.getByRole("link", { name: "Assistant connected" }),
  ).toBeVisible();
  const moved = await assistant.call("set_place", { sortie: id, place: other });
  expect(moved.isError).toBe(false);
  await expect(page.getByText(other!).first()).toBeVisible();
  const detail = await assistant.call("get_sortie", { sortie: id });
  expect(detail.structuredContent).toMatchObject({
    ...{ id, title, place: other, isRunByUser: true },
    lookingForDate: { firstDay: dayFromNow(9), days: 3 },
  });

  const lost = await assistant.call("get_sortie", { sortie: "nowhere" });
  expect(lost.content[0]?.text).toContain("list_sorties");
  // The next test starts with no tab of Sorties open.
  await page.context().close();
});

test("an assistant hears that nobody is signed in", async ({ page }) => {
  const hears = (words: RegExp) =>
    expect
      .poll(async () => (await assistant.call("list_sorties")).content[0]?.text)
      .toMatch(words);
  // The tab of another test may still be closing. Run by itself, this test finds
  // an earlier sign-in, which Accounts never gave.
  await hears(/is not open|sign in again/);
  await connectAssistant(page, assistant, { may: "Look only" });
  const refused = await assistant.call("list_sorties");
  expect(refused.isError).toBe(true);
  expect(refused.content[0]?.text).toContain("not signed in");
  await takeAccessBack(page);
  await hears(/sign in again/);
});
