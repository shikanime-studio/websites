import { expect, test } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import {
  expectFitForPhone,
  phone,
  testOnPhones,
} from "@shikanime-studio/config/phone-page";
import { answerShareSheet } from "@shikanime-studio/config/share-sheet";
import { whenAlive } from "@shikanime-studio/config/when-alive";
import * as fc from "fast-check";
import { makeQuickly, person } from "../testings/people";

/** Planning on a phone, where the link goes on through its own sheet. */

test.use(phone());

testOnPhones(["/", "/settings", "/legal/privacy", "/whats-new"]);

test("a sortie is made and sent to friends with one thumb", async ({
  browser,
}) => {
  const title = await generated(
    "The sortie",
    fc.stringMatching(/^[A-Z][a-z]{3,12} [a-z]{3,12}$/),
  );
  const { page } = await person(browser, "Hana", phone(320));
  const shared = await answerShareSheet(page);
  await makeQuickly(page, title);
  await whenAlive(page);
  const share = page.getByRole("button", { name: "Share", exact: true });
  await expect(share).toBeInViewport({ ratio: 1 });
  await share.tap();
  await expect.poll(shared).toEqual([page.url()]);
  await expectFitForPhone(page);
});
