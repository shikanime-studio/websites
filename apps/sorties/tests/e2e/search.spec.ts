import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import {
  expectPointed,
  goTo,
  lookFor,
  testStudioSearch,
} from "@shikanime-studio/config/studio-search";
import { whenAlive } from "@shikanime-studio/config/when-alive";
import { makeQuickly, person } from "../testings/people";

testStudioSearch("/");

test("a sortie is found from any page, and shown in the list", async ({
  browser,
}) => {
  const { page } = await person(browser, "Sora");
  const title = `Outing ${randomUUID()}`;
  await makeQuickly(page, title);
  const address = page.url();
  await page.goto("/");
  await whenAlive(page);
  await lookFor(page, title);
  await expectPointed(page, page.getByRole("link", { name: title }), "marked");
  await page.goto("/settings");
  await goTo(page, title, title);
  await expect(page).toHaveURL(address);
});
