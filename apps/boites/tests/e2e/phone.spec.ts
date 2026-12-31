import { expect, test } from "@playwright/test";
import {
  expectFitForPhone,
  phone,
  testOnPhones,
} from "@shikanime-studio/config/phone-page";
import { expectSteady } from "@shikanime-studio/config/steady-page";
import { add, newFiles, newNames } from "../testings/new-files";
import {
  act,
  filesIn,
  makeFolder,
  openFiles,
  signInWithRoom,
} from "../testings/people";

test.use(phone());

testOnPhones([
  "/",
  "/apps",
  "/settings",
  "/settings?section=storage",
  "/legal/privacy",
  "/whats-new",
]);

test("folders, windows and the bin fit the narrowest phone", async ({
  context,
  page,
  baseURL,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await signInWithRoom(context, baseURL);
  await openFiles(page);
  const [folder = "", other = ""] = await newNames(2);
  await makeFolder(page, folder);
  await makeFolder(page, other);
  await add(page, await newFiles(2));
  await expect(filesIn(page)).toHaveCount(2);
  await expectFitForPhone(page);
  await page.getByRole("button", { name: "Show as a list" }).tap();
  await expectFitForPhone(page);
  await page.getByLabel("Search your files").fill(folder);
  await expect(
    page.getByRole("list", { name: "Found" }).getByRole("listitem"),
  ).toHaveCount(1);
  await expectFitForPhone(page);
  await page.getByLabel("Search your files").fill("");
  for (const action of ["Rename", "Move to"]) {
    await act(page, folder, action);
    await expect(page.getByRole("dialog")).toBeVisible();
    await expectFitForPhone(page);
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
  }
  await act(page, folder, "Move to the bin");
  const tabs = page.getByRole("navigation", { name: "Boites on a phone" });
  await tabs.getByRole("link", { name: "Bin" }).tap();
  await expect(
    page.getByRole("list", { name: "In the bin" }).getByRole("listitem"),
  ).toHaveCount(1);
  await expectFitForPhone(page);
});

test("someone's files stay where they are while they load", async ({
  context,
  page,
  baseURL,
}) => {
  await signInWithRoom(context, baseURL);
  await openFiles(page);
  const [folder = ""] = await newNames(1);
  await makeFolder(page, folder);
  await add(page, await newFiles(2));
  await expect(filesIn(page)).toHaveCount(2);
  await expectSteady(page, ["/", "/bin", "/apps", "/settings"]);
});
