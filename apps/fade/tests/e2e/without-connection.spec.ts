import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { trouble, troubleWith } from "@shikanime-studio/config/attention";
import { generated } from "@shikanime-studio/config/generated";
import { goOffline } from "@shikanime-studio/config/offline-tests";
import * as fc from "fast-check";
import { takeModel } from "../testings/browser-model";
import { FakeDrive } from "../testings/drive";
import {
  enter,
  fixture,
  openAsk,
  openFolder,
  openOnPhone,
} from "../testings/folder";
import { playSignIn } from "../testings/provider";
import { FakeStudio } from "../testings/studio";

/** What the connection takes along when it goes, and brings back. */

const camera = fixture("_DSC0385.JPG");
const words = fc.stringMatching(/^[A-Z][a-z]{3,9}( [a-z]{3,9}){1,3}$/);
const keys = fc
  .stringMatching(/^[0-9a-f]{64}$/)
  .map((text) => `sk-or-v1-${text}`);
const codes = fc.stringMatching(/^[\w-]{20,40}$/);

const bar = (page: Page) => page.getByRole("region", { name: /^Ask/ });
/** The label beside what is greyed. */
const noConnection = (page: Page) =>
  page.getByRole("button", { name: "No connection", exact: true });
const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });

for (const [device, viewport] of [
  ["computer", { width: 1280, height: 800 }],
  ["phone", { width: 390, height: 700 }],
] as const) {
  test.describe(`on a ${device}`, () => {
    test.use({ viewport, hasTouch: device === "phone" });

    test("the assistant is greyed with the reason, and keeps what was typed", async ({
      page,
      context,
    }) => {
      await takeModel(context);
      const [key, code, typed] = await generated(
        "Without a connection",
        fc.tuple(keys, codes, words),
      );
      await playSignIn(context, "OpenRouter", { key, code, answers: [] });
      await openFolder(page, [camera]);
      await openAsk(page);
      await bar(page)
        .getByRole("link", { name: "Set up in the settings" })
        .click();
      const opened = page.waitForEvent("popup");
      await page.getByRole("link", { name: "Sign in with OpenRouter" }).click();
      const other = await opened;
      if (!other.isClosed()) await other.waitForEvent("close");
      await page.goBack();
      const field = bar(page).getByRole("textbox");
      const greyed = bar(page).locator('[inert] [role="textbox"]');
      await field.fill(typed);
      await expect(greyed).toHaveCount(0);

      await goOffline(context);
      await expect(noConnection(page)).toBeVisible();
      await expect(greyed).toHaveText(typed);
      await noConnection(page).click();
      await expect(
        page.getByRole("dialog", { name: "No connection." }),
      ).toContainText("What is greyed needs a connection.");
      await page.keyboard.press("Escape");
      await expect(trouble(page, "No connection.")).toHaveCount(1);

      await context.setOffline(false);
      await expect(noConnection(page)).toHaveCount(0);
      await expect(greyed).toHaveCount(0);
      await expect(field).toHaveText(typed);
    });

    test("photos are still saved here, and not sent", async ({
      page,
      context,
    }) => {
      await openFolder(page, [camera]);
      if (device === "phone") await openOnPhone(page, "Export");
      else await enter(page, "Export");
      const sent = ["A Transfert link", "A sortie"].map((name) =>
        button(page, name),
      );
      for (const one of sent) await expect(one).toBeEnabled();
      await goOffline(context);
      for (const one of sent) {
        await expect(one).toBeDisabled();
        await expect(one).toHaveAccessibleDescription(/No connection\./);
      }
      // One label is enough for both.
      await expect(noConnection(page)).toHaveCount(1);
      await expect(button(page, "This device")).toBeEnabled();
      await troubleWith(page, "No connection.");
      await page.keyboard.press("Escape");
      await context.setOffline(false);
      for (const one of sent) await expect(one).toBeEnabled();
    });
  });
}

test("an invitation waits for the connection with its address typed", async ({
  page,
  context,
}) => {
  const email = await generated("Invited", fc.emailAddress());
  await new FakeDrive().serve(context);
  await new FakeStudio().signIn(context, {
    ...{ id: "aiko", name: "Aiko", email: "aiko@example.com" },
  });
  await openFolder(page, [camera]);
  await enter(page, "Library");
  await button(page, "Share").click();
  const share = page.getByRole("dialog", { name: /^Share/ });
  const address = share.getByLabel("Email address");
  const invite = share.getByRole("button", { name: "Invite", exact: true });
  await address.fill(email);
  await expect(invite).toBeEnabled();
  await goOffline(context);
  await expect(invite).toBeDisabled();
  await expect(share.getByRole("switch")).toBeDisabled();
  await expect(address).toBeEditable();
  await context.setOffline(false);
  await expect(invite).toBeEnabled();
  await expect(address).toHaveValue(email);
});
