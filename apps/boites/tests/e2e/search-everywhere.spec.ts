import { expect, test } from "@playwright/test";
import {
  expectPointed,
  goTo,
  lookFor,
  testStudioSearch,
} from "@shikanime-studio/config/studio-search";
import { add, newFiles, newNames } from "../testings/new-files";
import {
  filesIn,
  makeFolder,
  openFiles,
  openFolder,
  signInWithRoom,
} from "../testings/people";

testStudioSearch("/guide");

test("a file is shown where it is, or the folder that leads to it", async ({
  context,
  page,
  baseURL,
}) => {
  await signInWithRoom(context, baseURL);
  await openFiles(page);
  const [file] = await newFiles(1);
  if (!file) throw new Error("There is no file.");
  const [folder = ""] = await newNames(1);
  await makeFolder(page, folder);
  await openFolder(page, folder);
  await add(page, [file]);
  await expect(filesIn(page)).toHaveCount(1);
  await expect(page.getByText("Waiting to be sent")).toHaveCount(0);
  await lookFor(page, file.name);
  await expectPointed(page, filesIn(page), "marked");

  await openFiles(page);
  await lookFor(page, file.name);
  const way = page.getByRole("link", { name: folder, exact: true });
  await expectPointed(page, way, "marked");
  await goTo(page, file.name, file.name);
  await expect(
    page.getByRole("dialog").getByText(file.text, { exact: true }),
  ).toBeVisible();
});
