import { expect, test } from "@playwright/test";
import { goOffline, visit } from "@shikanime-studio/config/offline-tests";
import { add, newFiles, newNames } from "../testings/new-files";
import {
  filesIn,
  makeFolder,
  openFolder,
  signInWithRoom,
} from "../testings/people";

test("all names can be searched without a connection, also of what waits", async ({
  context,
  page,
  baseURL,
}) => {
  await signInWithRoom(context, baseURL);
  const [sent, waiting] = await newFiles(2);
  if (!sent || !waiting) throw new Error("There are too few files.");
  const [folder = ""] = await newNames(1);
  await visit(page);
  await makeFolder(page, folder);
  await openFolder(page, folder);
  await add(page, [sent]);
  await expect(filesIn(page)).toHaveCount(1);
  await expect(page.getByText("Waiting to be sent")).toHaveCount(0);
  await page.goto("/");
  const field = page.getByLabel("Search your files");
  const found = page.getByRole("list", { name: "Found" }).getByRole("listitem");
  await field.fill(sent.name);
  await expect(found).toHaveCount(1);
  await field.fill("");

  await goOffline(context);
  await openFolder(page, folder);
  await add(page, [waiting]);
  await expect(filesIn(page)).toHaveCount(2);
  await page.goto("/");
  for (const { name, text } of [waiting, sent]) {
    await field.fill(name);
    await expect(found).toHaveCount(1);
    await expect(found).toContainText(`Your files / ${folder}`);
    if (name === sent.name) continue;
    await found.getByRole("link", { name }).click();
    await expect(
      page.getByRole("dialog").getByText(text, { exact: true }),
    ).toBeVisible();
    await page.goto("/");
  }
});
