import type { Assistant } from "@shikanime-studio/mcp/testings/assistant";
import { expect } from "@playwright/test";
import { connectAssistant } from "@shikanime-studio/config/connected-assistant";
import {
  codeIn,
  startAssistant,
} from "@shikanime-studio/mcp/testings/assistant";
import { signIn } from "../testings/sign-in";
import { test } from "../testings/without-google";

/** What an assistant gets to know of an account, which is little. */

// Several pages, one after the other, that a new server first compiles.
test.describe.configure({ timeout: 90_000 });

let assistant: Assistant;
test.beforeAll(async () => {
  assistant = await startAssistant("accounts");
});
test.afterAll(() => {
  assistant.stop();
});

test("an assistant sees notifications and apps, and no address", async ({
  page,
}) => {
  const { email } = await signIn(page);
  const away = await assistant.call("list_news");
  expect(away.content[0]?.text).toContain("/preferences?section=assistant");
  await connectAssistant(page, codeIn(away), { settings: "/preferences" });

  const news = await assistant.call("list_news");
  expect(news.structuredContent).toEqual({ total: 0, news: [] });
  const apps = await assistant.call("list_connected_apps");
  expect(apps.structuredContent).toEqual({ apps: [] });
  expect(JSON.stringify([news, apps])).not.toContain(email);
});
