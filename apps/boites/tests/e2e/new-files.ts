import type { Page } from "@playwright/test";
import { Buffer } from "node:buffer";
import { generated } from "@shikanime-studio/config/generated";
import * as fc from "fast-check";

const fileName = /^[a-z]{4,10}\.txt$/;
const fileText = /^\w{10,40}$/;
const folderName = /^[A-Z][a-z]{5,12}$/;

/** Files of text, each with a name of its own. */
export const newFiles = async (count: number) => {
  const files = await generated(
    "The files",
    fc.uniqueArray(
      fc.record({
        name: fc.stringMatching(fileName),
        text: fc.stringMatching(fileText),
      }),
      { minLength: count, maxLength: count, selector: ({ name }) => name },
    ),
  );
  return files.map(({ name, text }) => ({
    ...{ name, text, mimeType: "text/plain" },
    buffer: Buffer.from(text),
  }));
};
type Files = Awaited<ReturnType<typeof newFiles>>;

/** Names for folders, all different. */
export const newNames = (count: number) =>
  generated(
    "The folders",
    fc.uniqueArray(fc.stringMatching(folderName), {
      minLength: count,
      maxLength: count,
    }),
  );

export const add = (page: Page, files: Files) =>
  page
    .getByLabel("Files to add")
    .setInputFiles(
      files.map(({ name, mimeType, buffer }) => ({ name, mimeType, buffer })),
    );
