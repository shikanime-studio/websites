import type { Assistant } from "@shikanime-studio/mcp/testings/assistant";
import { expect, test } from "@playwright/test";
import { connectAssistant } from "@shikanime-studio/config/connected-assistant";
import {
  codeIn,
  startAssistant,
} from "@shikanime-studio/mcp/testings/assistant";
import { Schema } from "effect";

/** An assistant that looks things up in Reiya, for anybody. */

// Several pages, one after the other, that a new server first compiles.
test.describe.configure({ timeout: 90_000 });

let assistant: Assistant;
test.beforeAll(async () => {
  assistant = await startAssistant("reiya");
});
test.afterAll(() => {
  assistant.stop();
});

const Named = Schema.Struct({ id: Schema.String, title: Schema.String });
const readConventions = Schema.decodeUnknownSync(
  Schema.Struct({ total: Schema.Finite, conventions: Schema.Array(Named) }),
);

test("an assistant finds a convention, and what is sold there", async ({
  page,
}) => {
  const away = await assistant.call("list_conventions");
  expect(away.isError).toBe(true);
  // There is nothing to edit, so there is nothing to choose.
  await connectAssistant(page, codeIn(away));

  const all = await assistant.call("list_conventions");
  const { conventions, total } = readConventions(all.structuredContent);
  expect(total).toBeGreaterThan(0);
  const [first] = conventions;
  const one = await assistant.call("get_convention", { convention: first!.id });
  expect(one.structuredContent).toMatchObject({ name: first!.title });
  const found = await assistant.call("list_conventions", {
    search: first!.title,
  });
  expect(readConventions(found.structuredContent).conventions).toContainEqual(
    first,
  );
  const merch = await assistant.call("list_merch", { limit: 1 });
  expect(merch.isError).toBe(false);

  const lost = await assistant.call("get_convention", { convention: "none" });
  expect(lost.content[0]?.text).toContain("list_conventions");

  await page.goto("/explore");
  await expect(
    page.getByRole("link", { name: "Assistant connected" }),
  ).toBeVisible();
});
