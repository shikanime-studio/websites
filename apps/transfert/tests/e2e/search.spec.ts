import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import {
  expectPointed,
  goTo,
  lookFor,
  testStudioSearch,
} from "@shikanime-studio/config/studio-search";
import { sendAsSomeoneNew, smallFiles } from "../testings/sending";

testStudioSearch("/");

test("a link is found from any page, and shown in the list", async ({
  page,
}) => {
  const title = `Trip ${randomUUID()}`;
  const files = await generated("The files", smallFiles(1, 2));
  await sendAsSomeoneNew(page, files, { title });
  await page.goto("/settings");
  await goTo(page, title, title);
  await expect(page).toHaveURL("/");
  const row = page.locator("[data-link]");
  await expectPointed(page, row, "chosen");
  await lookFor(page, title);
  await expectPointed(page, row, "marked");
});
