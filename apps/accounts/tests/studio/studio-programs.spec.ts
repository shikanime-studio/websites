import type { Page } from "@playwright/test";
import type { Assistant } from "@shikanime-studio/companion/testings/assistant";
import { expect, test } from "@playwright/test";
import { startAssistant } from "@shikanime-studio/companion/testings/assistant";
import { developmentSite } from "@shikanime-studio/design/ports";
import { picture, startProject, withoutFolders } from "../testings/fade";
import { answer, enterApp, person } from "../testings/people";

/**
 * A program on someone's computer signs in once, and then talks with the tab
 * that they have open. Nothing stands in for Accounts or for Fade.
 */

const fade = developmentSite("fade");

let assistant: Assistant;
test.beforeAll(async () => {
  assistant = await startAssistant("fade", { isSignedIn: false });
});
test.afterAll(() => assistant.stop());

const sign = (page: Page, name: string) =>
  page.getByRole("banner").getByRole("link", { name, exact: true });

const linkIn = (text = "") => {
  const [link] = /http:\/\/127\.0\.0\.1:\d+\//.exec(text) ?? [];
  if (link === undefined) throw new Error(`There is no link in: ${text}`);
  return link;
};

test("a program signs in once, and sees what is open in Fade", async ({
  browser,
}) => {
  const who = await person(browser);
  const { page } = who;
  await withoutFolders(page);
  await enterApp(who, "fade");

  await test.step("it says where to sign in, and they let it in", async () => {
    const away = await assistant.call("list_photos");
    expect(away.isError).toBe(true);
    await page.goto(linkIn(away.content[0]?.text));
    await expect(page.getByText("Studio on your computer")).toBeVisible();
    await answer(page, "Allow");
  });

  await test.step("they are in the settings of Fade, which connects by itself", async () => {
    await page.waitForURL(`${fade}/settings?section=assistant#computer`);
    await expect(page.getByText("Connected on this computer")).toBeVisible();
  });

  const seesPhoto = () =>
    expect(async () => {
      const list = await assistant.call("list_photos");
      expect(JSON.stringify(list.structuredContent)).toContain(picture);
    }).toPass({ timeout: 60_000 });

  await test.step("it sees the photo, on this computer", async () => {
    await startProject(page, "Moonrise");
    await seesPhoto();
    await expect(sign(page, "Assistant connected")).toBeVisible();
  });

  await test.step("on another device it goes online, and Fade says so", async () => {
    // That device never looks for programs, as none sent anyone there.
    await page.evaluate(() =>
      localStorage.setItem("studio-assistant-reach", JSON.stringify("online")),
    );
    await page.reload();
    await seesPhoto();
    await expect(
      sign(page, "Assistant connected online, through our server"),
    ).toBeVisible();
  });
});
