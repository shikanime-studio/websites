import type { Assistant } from "@shikanime-studio/companion/testings/assistant";
import { expect, test } from "@playwright/test";
import {
  connectAssistant,
  loseAccounts,
} from "@shikanime-studio/config/connected-assistant";
import { startAssistant } from "@shikanime-studio/companion/testings/assistant";
import { Schema } from "effect";
import { add, newFiles, newNames } from "../testings/new-files";
import {
  filesIn,
  openFiles,
  openFolder,
  signInWithRoom,
} from "../testings/people";

/** An assistant that sorts the files of someone. */

// Several pages, one after the other, that a new server first compiles.
test.describe.configure({ timeout: 90_000 });

let assistant: Assistant;
test.beforeAll(async () => {
  assistant = await startAssistant("boites");
});
test.afterAll(() => assistant.stop());

const Entry = Schema.Struct({
  path: Schema.String,
  name: Schema.String,
  kind: Schema.String,
});
const readEntry = Schema.decodeUnknownSync(Entry);
const readList = Schema.decodeUnknownSync(
  Schema.Struct({ entries: Schema.Array(Entry) }),
);

test("an assistant puts a file in a folder that it makes", async ({
  context,
  page,
  baseURL,
}) => {
  await signInWithRoom(context, baseURL);
  await openFiles(page);
  const [file] = await newFiles(1);
  const [folder = "", renamed = ""] = await newNames(2);
  if (!file) throw new Error("There is no file.");
  await add(page, [file]);
  await expect(filesIn(page)).toHaveCount(1);
  await expect(page.getByText("Waiting to be sent")).toHaveCount(0);

  await connectAssistant(page, assistant, { may: "Look only" });
  const answer = await assistant.call("list_folder");
  const [listed] = readList(answer.structuredContent).entries;
  expect(listed).toMatchObject({ name: file.name, kind: "file" });
  expect(JSON.stringify(answer)).not.toContain(file.text);
  const refused = await assistant.call("make_folder", { name: folder });
  expect(refused.isError).toBe(true);

  await page.getByRole("radio", { name: "Look and edit" }).click();
  const made = await assistant.call("make_folder", { name: folder });
  expect(made.isError).toBe(false);
  // It may wait here for a moment, until Boites has it.
  await expect(async () => {
    const moved = await assistant.call("move_item", {
      item: listed!.path,
      folder: readEntry(made.structuredContent).path,
      name: renamed,
    });
    expect(moved.isError).toBe(false);
  }).toPass({ timeout: 30_000 });

  // What both have been given stays good without a connection.
  await loseAccounts(page);
  await expect(page.getByText("Connected on this computer")).toBeVisible();
  const { structuredContent } = await assistant.call("list_folder");
  expect(readList(structuredContent).entries).toMatchObject([{ name: folder }]);

  await page.goto("/");
  await expect(filesIn(page)).toHaveCount(0);
  await openFolder(page, folder);
  await expect(filesIn(page)).toContainText(renamed);
});
