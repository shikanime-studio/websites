import type { Assistant } from "@shikanime-studio/mcp/testings/assistant";
import { expect, test } from "@playwright/test";
import { connectAssistant } from "@shikanime-studio/config/connected-assistant";
import { generated } from "@shikanime-studio/config/generated";
import {
  codeIn,
  startAssistant,
} from "@shikanime-studio/mcp/testings/assistant";
import { Schema } from "effect";
import * as fc from "fast-check";
import { sendAsSomeoneNew, smallFiles } from "../testings/sending";

/** An assistant that looks after the links of someone. */

// Several pages, one after the other, that a new server first compiles.
test.describe.configure({ timeout: 90_000 });

let assistant: Assistant;
test.beforeAll(async () => {
  assistant = await startAssistant("transfert");
});
test.afterAll(() => {
  assistant.stop();
});

const readList = Schema.decodeUnknownSync(
  Schema.Struct({
    transfers: Schema.Array(
      Schema.Struct({
        id: Schema.String,
        files: Schema.Finite,
        title: Schema.String,
        hasPassword: Schema.Boolean,
      }),
    ),
  }),
);

test("an assistant sees the links someone sent, and says more of one", async ({
  page,
}) => {
  const [before, after] = await generated(
    "what the files are of",
    fc.uniqueArray(fc.stringMatching(/^[A-Z][a-zéàü ]{2,20}[a-z]$/), {
      minLength: 2,
      maxLength: 2,
    }),
  );
  const password = "a-secret-of-the-link";
  const files = await generated("what is sent", smallFiles(1, 3));
  await sendAsSomeoneNew(page, files, { title: before!, password });

  const away = await assistant.call("list_transfers");
  await connectAssistant(page, codeIn(away), { may: "Look and edit" });
  const answer = await assistant.call("list_transfers");
  const [link] = readList(answer.structuredContent).transfers;
  expect(link).toMatchObject({
    ...{ title: before, hasPassword: true, files: files.length },
  });
  expect(JSON.stringify(answer)).not.toContain(password);

  const changed = await assistant.call("change_transfer", {
    transfer: link!.id,
    title: after,
  });
  expect(changed.isError).toBe(false);
  await page.goto("/");
  await expect(page.getByText(after!).first()).toBeVisible();
});
