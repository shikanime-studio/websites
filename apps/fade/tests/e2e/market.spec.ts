import type { Browser, Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import { expectFitForPhone, phone } from "@shikanime-studio/config/phone-page";
import { LookTags } from "@shikanime-studio/effects/tags";
import * as fc from "fast-check";
import { answerForAccounts } from "./accounts";
import { choose, enter, fixture, openFolder } from "./folder";

/** Sharing what one made, looking at it, and adding what others shared. */

const camera = fixture("_DSC0385.JPG");

const word = fc.stringMatching(/^[A-Z][a-z]{5,9}$/);
const sentence = fc
  .array(word, { minLength: 2, maxLength: 5 })
  .map((words) => words.join(" "));
const cases = fc.record({
  person: fc.record({
    ...{
      sub: fc.uuid(),
      name: word,
      email: fc.emailAddress({ size: "small" }),
    },
    email_verified: fc.constant(true),
  }),
  first: word,
  second: word,
  about: sentence,
  tag: fc.constantFrom(...LookTags),
  reason: sentence,
  note: sentence,
});

const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
const module = (page: Page, name: string) =>
  page
    .getByRole("list", { name: "Modules" })
    .getByRole("listitem", { name, exact: true });
const sent = (page: Page) =>
  page.getByRole("list", { name: "What you shared" });
const checks = (page: Page) =>
  page.getByRole("list", { name: "Checked just now" });

/** What the pages ask the server of Fade, and not its code of that name. */
const calls = /\/rpc\/?$/;

/** Signs in where the page offers it, which leads back to the page. */
async function signIn(page: Page, name: string) {
  await page.getByRole("main").getByRole("button", { name: "Sign in" }).click();
  await expect(
    page.getByRole("banner").getByRole("button", { name }),
  ).toBeVisible();
}

const forEveryone = (page: Page) =>
  page.getByRole("radio", { name: /^The marketplace/ }).check();

/** Someone else, on another device. */
async function visitor(browser: Browser) {
  const context = await browser.newContext();
  return context.newPage();
}

const tagName = (tag: string) => tag[0]!.toUpperCase() + tag.slice(1);

test("an effect is shared, looked at, added by others, and stopped", async ({
  browser,
  page,
}) => {
  const { person, first, second, about, tag, note, reason } = await generated(
    "a case",
    cases,
  );
  const accounts = await answerForAccounts(person, "admin");
  try {
    await openFolder(page, [camera]);
    await enter(page, "Effects");
    await button(page, "Add effect").click();
    await page.getByRole("menuitem", { name: "Example: halftone" }).click();
    await expect(page.getByText("The effect is this code.")).toBeVisible();

    await test.step("its author sends it", async () => {
      await page.goto("/modules");
      await page.getByRole("link", { name: "Share your own" }).click();
      // Everyone sees the page, and what is needed to send.
      await forEveryone(page);
      await expect(button(page, "Send for review")).toBeDisabled();
      await signIn(page, person.name);
      await forEveryone(page);
      await expect(
        page.getByRole("textbox", { name: /^Your name/ }),
      ).toHaveValue(person.name);
      await page
        .getByRole("textbox", { name: "Name", exact: true })
        .fill(first);
      await expect(
        checks(page).getByRole("img", { name: "To fix" }),
      ).toHaveCount(1);
      await page.getByRole("textbox", { name: /^What it does/ }).fill(about);
      await page
        .getByRole("group", { name: "Tags" })
        .getByRole("button", { name: tagName(tag), exact: true })
        .click();
      await expect(checks(page).getByRole("img", { name: "Done" })).toHaveCount(
        3,
      );
      await button(page, "Send for review").click();
      await expect(sent(page)).toContainText("Version 1 waits");
    });

    await test.step("an admin accepts it", async () => {
      await page.goto("/modules");
      // Nobody has it yet.
      await expect(module(page, first)).toHaveCount(0);
      await page.getByRole("link", { name: "To review" }).click();
      const waiting = page.getByRole("listitem", { name: first, exact: true });
      await waiting.getByRole("link", { name: first }).click();
      await expect(waiting).toContainText(about);
      await expect(waiting.getByRole("img", { name: "Done" })).toHaveCount(2);
      await button(page, `Accept ${first}`).click();
      await expect(waiting).toHaveCount(0);
    });

    const other = await visitor(browser);
    /** Once it is here, it says itself what it is called. */
    let label = "";
    await test.step("someone else adds it", async () => {
      await other.goto("/modules");
      await other
        .getByRole("textbox", { name: "Search the modules" })
        .fill(first);
      await module(other, first).getByRole("link", { name: first }).click();
      await expect(other.getByText(`By ${person.name}`)).toBeVisible();
      await button(other, `Add ${first}`).click();
      const added = other.getByRole("switch");
      await expect(added).toBeChecked();
      label = (await other.getByRole("heading", { level: 1 }).textContent())!;
    });

    await test.step("the list is there without the server", async () => {
      await other.route(calls, (route) => route.abort());
      await other.goto("/modules");
      await expect(other.getByRole("list", { name: "Modules" })).toContainText(
        label,
      );
      await other.goBack();
      await expect(other.getByRole("switch")).toBeChecked();
      await other.unroute(calls);
    });

    await test.step("another version comes back with a note", async () => {
      await page.goto("/modules/send");
      const name = page.getByRole("textbox", { name: "Name", exact: true });
      // It starts with what was sent last.
      await expect(name).toHaveValue(first);
      await name.fill(second);
      await button(page, "Send for review").click();
      await expect(sent(page)).toContainText("Version 2 waits");
      await page.goto("/modules/review");
      const waiting = page.getByRole("listitem", { name: second, exact: true });
      await waiting.getByRole("link", { name: second }).click();
      await expect(waiting).toContainText("Update of version 1");
      await expect(waiting).toContainText("Only its words changed.");
      await button(page, `Send ${second} back with a note`).click();
      const dialog = page.getByRole("dialog");
      await dialog.getByRole("textbox", { name: "Note" }).fill(note);
      await dialog.getByRole("button", { name: /^Send/ }).click();
      await expect(waiting).toHaveCount(0);
      await page.goto("/modules/send");
      await expect(sent(page)).toContainText(`Version 2 came back: ${note}`);
      await expect(sent(page)).toContainText("Everyone still has version 1.");
    });

    await test.step("someone reports it, and an admin stops it", async () => {
      await other
        .getByRole("banner")
        .getByRole("button", { name: "Sign in" })
        .click();
      await button(other, `Report ${label}`).click();
      const words = other.getByRole("dialog");
      await words.getByRole("textbox", { name: "What is wrong" }).fill(note);
      await words.getByRole("button", { name: /^Report/ }).click();
      await expect(words).toBeHidden();

      await page.goto("/modules/review");
      const reported = page.getByRole("list", { name: "Reported" });
      const one = reported.getByRole("listitem").filter({ hasText: note });
      await one.getByRole("button", { name: /everywhere$/ }).click();
      const dialog = page.getByRole("dialog");
      await dialog.getByRole("textbox", { name: "Reason" }).fill(reason);
      await dialog.getByRole("button", { name: /everywhere$/ }).click();
      await expect(one).toHaveCount(0);

      await other.reload();
      await expect(other.getByRole("switch")).toBeDisabled();
      await expect(other.getByRole("switch")).not.toBeChecked();
      await expect(other.getByRole("article")).toContainText(reason);
    });

    await test.step("it was a mistake, and all is as before", async () => {
      const stopped = page.getByRole("list", { name: "Stopped" });
      const one = stopped.getByRole("listitem").filter({ hasText: reason });
      await one.getByRole("button", { name: /^Give/ }).click();
      await expect(one).toHaveCount(0);
      await other.reload();
      await expect(other.getByRole("switch")).toBeEnabled();
      await expect(other.getByRole("switch")).toBeChecked();
    });
    await test.step("its author takes it away", async () => {
      await page.goto("/modules/send");
      await button(page, `Take ${second} away`).click();
      await page
        .getByRole("alertdialog")
        .getByRole("button", { name: `Take ${second} away` })
        .click();
      await expect(sent(page)).toContainText("Nobody can add it now.");
      // Who has it keeps it.
      await other.reload();
      await expect(other.getByRole("switch")).toBeChecked();
    });
    await other.context().close();
  } finally {
    accounts.close();
  }
});

test("an effect is given to a friend by its link", async ({
  browser,
  context,
  page,
}) => {
  const { person, first, second, about, tag, reason } = await generated(
    "a case",
    cases,
  );
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const accounts = await answerForAccounts(person, "admin");
  try {
    let link = "";
    await test.step("its author shares it, without a tag or a review", async () => {
      await openFolder(page, [camera]);
      await enter(page, "Effects");
      await button(page, "Add effect").click();
      await page.getByRole("menuitem", { name: "Example: halftone" }).click();
      await expect(page.getByText("The effect is this code.")).toBeVisible();
      await page.goto("/modules/send");
      await signIn(page, person.name);
      await page
        .getByRole("textbox", { name: "Name", exact: true })
        .fill(first);
      await page.getByRole("textbox", { name: /^What it does/ }).fill(about);
      await button(page, "Share").click();
      await expect(sent(page)).toContainText("Anyone with the link can add");
      await sent(page)
        .getByRole("button", { name: `Link to ${first}` })
        .click();
      await expect(sent(page)).toContainText("Copied!");
      link = await page.evaluate(() => navigator.clipboard.readText());
    });

    const friend = await visitor(browser);
    const opened = friend.getByRole("article");
    await test.step("a friend tries it and adds it", async () => {
      await friend.goto("/modules");
      await expect(module(friend, first)).toHaveCount(0);
      await friend.goto(link);
      await expect(opened).toContainText("Not reviewed");
      await expect(opened).toContainText(about);
      await expect(opened).toContainText(`By ${person.name}`);
      await expect(opened.getByRole("slider").first()).toBeVisible();
      await button(friend, `Add ${first}`).click();
      await expect(friend.getByRole("switch")).toBeChecked();
      await friend.reload();
      await expect(friend.getByRole("switch")).toBeChecked();
      await expect(opened).toContainText("Not reviewed");
    });

    await test.step("a friend reports it, and an admin can look at it", async () => {
      await friend
        .getByRole("banner")
        .getByRole("button", { name: "Sign in" })
        .click();
      await opened.getByRole("button", { name: /^Report/ }).click();
      const words = friend.getByRole("dialog");
      await words.getByRole("textbox", { name: "What is wrong" }).fill(reason);
      await words.getByRole("button", { name: /^Report/ }).click();
      await expect(words).toBeHidden();
      await page.goto("/modules/review");
      const one = page
        .getByRole("list", { name: "Reported" })
        .getByRole("listitem")
        .filter({ hasText: reason });
      await expect(one.getByRole("link", { name: first })).toHaveAttribute(
        "href",
        new URL(link).pathname,
      );
      await one.getByRole("button", { name: /^Nothing/ }).click();
      await expect(one).toHaveCount(0);
    });

    await test.step("on the marketplace, its link stays the same", async () => {
      await page.goto("/modules/send");
      await page
        .getByRole("textbox", { name: "Name", exact: true })
        .fill(second);
      await forEveryone(page);
      await page
        .getByRole("group", { name: "Tags" })
        .getByRole("button", { name: tagName(tag), exact: true })
        .click();
      await button(page, "Send for review").click();
      await expect(sent(page)).toContainText("The link leads to version 1.");
      await page.goto("/modules/review");
      const waiting = page.getByRole("listitem", { name: second, exact: true });
      await waiting.getByRole("link", { name: second }).click();
      await button(page, `Accept ${second}`).click();
      await expect(waiting).toHaveCount(0);
      await friend.goto(link);
      await expect(opened).toContainText(`By ${person.name}`);
      await expect(opened).not.toContainText("Not reviewed");
      await page.goto("/modules/send");
      await expect(
        page.getByRole("radio", { name: /^Anyone with the link/ }),
      ).toBeDisabled();
    });

    await test.step("its author takes it away", async () => {
      await button(page, `Take ${second} away`).click();
      await page
        .getByRole("alertdialog")
        .getByRole("button", { name: `Take ${second} away` })
        .click();
      await expect(sent(page)).toContainText("You took it away.");
      const late = await visitor(browser);
      await late.goto(link);
      await expect(late.getByText("There is no module here")).toBeVisible();
      await friend.reload();
      await expect(friend.getByRole("switch")).toBeChecked();
      await late.context().close();
    });
    await friend.context().close();
  } finally {
    accounts.close();
  }
});

test.describe("on a phone", () => {
  test.use(phone());

  test("a preset that only works here says why, and one for all is sent", async ({
    page,
  }) => {
    const { person, first, second, about, tag } = await generated(
      "a case",
      cases,
    );
    const settings = { light: { contrast: 0.3 } };
    const presets = [
      { id: randomUUID(), name: first, modules: { ...settings, paint: {} } },
      { id: randomUUID(), name: second, modules: settings },
    ];
    await page.addInitScript((kept) => {
      localStorage.setItem("fade-presets", kept);
    }, JSON.stringify(presets));
    const accounts = await answerForAccounts(person);
    try {
      await page.goto("/modules/send");
      await signIn(page, person.name);
      const wrong = checks(page)
        .getByRole("listitem")
        .filter({
          has: page.getByRole("img", { name: "To fix" }),
        });
      await expect(wrong.filter({ hasText: "paint" })).toBeVisible();
      await expectFitForPhone(page);

      // The address says which one it is, so that it stays after a reload.
      await choose(page, "What you share", `${second}, a preset`);
      await expect(page).toHaveURL(new RegExp(presets[1]!.id));
      await page.reload();
      await forEveryone(page);
      await page.getByRole("textbox", { name: /^What it does/ }).fill(about);
      await page
        .getByRole("group", { name: "Tags" })
        .getByRole("button", { name: tagName(tag), exact: true })
        .click();
      await expect(wrong).toHaveCount(0);
      await button(page, "Send for review").click();
      await expect(sent(page)).toContainText("Version 1 waits");

      await button(page, `Take ${second} away`).click();
      await page
        .getByRole("alertdialog")
        .getByRole("button", { name: `Take ${second} away` })
        .click();
      await expect(sent(page)).toContainText("You took it away.");

      // By link it needs no tag, and its author sees what others see.
      await page.getByRole("radio", { name: /^Anyone with the link/ }).check();
      await button(page, "Share").click();
      await expect(sent(page)).toContainText("Anyone with the link can add");
      await page.goto(`/modules/${presets[1]!.id}`);
      const opened = page.getByRole("article", { name: second });
      await expect(opened).toContainText("Not reviewed");
      await expect(button(page, `Add ${second}`)).toBeVisible();
      await expectFitForPhone(page);

      // They are no admin, so what others sent is not for them.
      await page.goto("/modules/review");
      await expect(page.getByText("Only admins of the studio")).toBeVisible();
      await expect(page.getByRole("list", { name: "To review" })).toHaveCount(
        0,
      );
      await expectFitForPhone(page);
    } finally {
      accounts.close();
    }
  });
});
