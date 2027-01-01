import type { Page } from "@playwright/test";
import type { SignInName } from "../testings/provider";
import { expect, test } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import * as fc from "fast-check";
import { giveModel, takeModel } from "../testings/browser-model";
import {
  fixture,
  openAsk,
  openFolder,
  picture,
  settled,
} from "../testings/folder";
import { playSignIn } from "../testings/provider";

/** Asking for an edit after signing in for a model, with no key to copy. */

const camera = fixture("_DSC0385.JPG");
const words = fc.stringMatching(/^[A-Z][a-z]{3,9}( [a-z]{3,9}){1,3}$/);
const rest = fc.stringMatching(/^[0-9a-f]{64}$/);
const starts = { OpenRouter: "sk-or-v1-", "Hugging Face": "hf_oauth_" };
const keysOf = (provider: SignInName) =>
  rest.map((text) => starts[provider] + text);
const providers = ["OpenRouter", "Hugging Face"] as const;
const models = fc.stringMatching(/^[A-Z][a-z]{3,9}(-[a-z]{3,9}){1,3}$/);
const codes = fc.stringMatching(/^[\w-]{20,40}$/);
const amount = fc.integer({ min: 20, max: 80 }).map((cents) => cents / 100);

const bar = (page: Page) => page.getByRole("region", { name: /^Ask/ });
const signIn = (page: Page, provider: SignInName) =>
  page.getByRole("link", { name: `Sign in with ${provider}` });
/** A button once the list is long, as it has a field to search then. */
const model = (page: Page) =>
  page
    .getByRole("combobox", { name: "Model" })
    .or(page.getByRole("button", { name: "Model" }));
const heading = (page: Page) => page.getByRole("heading", { level: 1 });

/** Presses the button, and gives the window that it opened. */
async function pressed(page: Page, provider: SignInName) {
  const opened = page.waitForEvent("popup");
  await signIn(page, provider).click();
  return opened;
}

/** Signs in, after which the window is gone. */
async function signedIn(page: Page, provider: SignInName) {
  const other = await pressed(page, provider);
  if (!other.isClosed()) await other.waitForEvent("close");
}

/** All that this browser keeps for Fade, as text. */
const kept = (page: Page) =>
  page.evaluate(async () => {
    const all: unknown[] = [{ ...localStorage }, { ...sessionStorage }];
    const answerOf = <A>(request: IDBRequest<A>) =>
      new Promise<A>((resolve, reject) => {
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
    for (const { name = "" } of await indexedDB.databases()) {
      const database = await answerOf(indexedDB.open(name));
      for (const store of database.objectStoreNames) {
        const values = await answerOf(
          database.transaction(store).objectStore(store).getAll(),
        );
        all.push(name, store, values);
      }
      database.close();
    }
    return JSON.stringify(all, (_, value: unknown) =>
      value instanceof Uint8Array ? new TextDecoder().decode(value) : value,
    );
  });

async function choose(page: Page, name: string) {
  await model(page).click();
  await page.getByRole("option").first().waitFor();
  const search = page.getByPlaceholder("Find a model");
  if (await search.isVisible()) await search.fill(name);
  await page.getByRole("option", { name }).click();
}

for (const [at, [device, viewport]] of (
  [
    ["computer", { width: 1280, height: 800 }],
    ["phone", { width: 390, height: 700 }],
  ] as const
).entries()) {
  const provider = providers[at] ?? "OpenRouter";
  test.describe(`on a ${device}`, () => {
    test.use({ viewport, hasTouch: device === "phone" });

    test(`signing in with ${provider} in the settings is all it takes`, async ({
      page,
      context,
    }) => {
      await takeModel(context);
      const [key, code, exposure, asked, said] = await generated(
        "Sign in",
        fc.tuple(keysOf(provider), codes, amount, words, words),
      );
      const sent = await playSignIn(context, provider, {
        ...{ key, code },
        answers: [
          { calls: [{ tool: "adjust_light", input: { exposure } }], say: "" },
          { calls: [], say: said },
        ],
      });
      await openFolder(page, [camera]);
      const before = await settled(page, camera.name);
      await openAsk(page);
      await bar(page)
        .getByRole("link", { name: "Set up in the settings" })
        .click();
      await signedIn(page, provider);
      await page.goBack();

      await expect(
        bar(page).getByText(new RegExp(`is sent to ${provider}`)),
      ).toBeVisible();
      await bar(page).getByRole("textbox").fill(asked);
      await bar(page).getByRole("textbox").press("Enter");
      await expect(
        bar(page).getByRole("status", { name: "Result" }),
      ).toHaveText(said);
      await expect.poll(() => picture(page, camera.name)).not.toBe(before);

      expect(sent.some(({ body }) => body.includes(asked))).toBe(true);
      const all = await kept(page);
      expect(all).toContain("fade-accounts");
      expect(all).not.toContain(key);
      for (const { body } of sent) {
        expect(body).not.toContain(key);
        expect(body).not.toContain(camera.name);
      }
    });

    test("the models of the browser and of providers are in one list", async ({
      page,
      context,
    }) => {
      const isLong = device === "phone";
      const [key, code, names] = await generated(
        "One list",
        fc.tuple(
          keysOf(provider),
          codes,
          fc.uniqueArray(models, {
            minLength: isLong ? 9 : 2,
            maxLength: isLong ? 40 : 5,
          }),
        ),
      );
      const [first = "", second = ""] = names;
      await giveModel(page, { state: "available", answers: [] });
      await playSignIn(context, provider, {
        ...{ key, code, answers: [], models: names },
      });
      await page.goto("/settings?section=ai");
      await expect(model(page)).toHaveText("Model of this browser");
      await signedIn(page, provider);
      for (const name of [second, "Model of this browser", first]) {
        await choose(page, name);
        await expect(model(page)).toHaveText(name);
        await page.reload();
        await expect(model(page)).toHaveText(name);
      }
    });
  });
}

test("one can sign out, and the browser forgets the key", async ({
  page,
  context,
}) => {
  await takeModel(context);
  const [key, code] = await generated(
    "Sign out",
    fc.tuple(keysOf("OpenRouter"), codes),
  );
  await playSignIn(context, "OpenRouter", { key, code, answers: [] });
  await page.goto("/settings?section=ai");
  await signedIn(page, "OpenRouter");
  const other = await context.newPage();
  await other.goto("/settings?section=ai");
  await other.getByRole("button", { name: "Sign out" }).click();
  for (const tab of [other, page]) {
    await expect(signIn(tab, "OpenRouter")).toBeVisible();
  }
  expect(await kept(page)).not.toContain('sealed",[{');
});

test("a key that Fade once kept is erased by any page", async ({ page }) => {
  const key = await generated("Old key", keysOf("OpenRouter"));
  await page.goto("/");
  await page.evaluate(
    (text) => {
      localStorage.setItem("fade-own-key", text);
    },
    JSON.stringify({ access: [{ provider: "openrouter", key }] }),
  );
  await page.reload();
  await expect.poll(() => kept(page)).not.toContain(key);
  await page.goto("/settings?section=ai");
  await expect(signIn(page, "OpenRouter")).toBeVisible();
  await expect(page.getByRole("textbox")).toHaveCount(0);
});

test("without the list of a provider, a few of its models are still there", async ({
  page,
  context,
}) => {
  await takeModel(context);
  const [key, code] = await generated(
    "No list",
    fc.tuple(keysOf("Hugging Face"), codes),
  );
  await playSignIn(context, "Hugging Face", {
    ...{ key, code, answers: [], models: [] },
  });
  await page.goto("/settings?section=ai");
  await signedIn(page, "Hugging Face");
  await expect(page.getByText(/^Hugging Face did not say/)).toBeVisible();
  await model(page).click();
  await expect(page.getByRole("option")).not.toHaveCount(1);
});

test("a window that can't close says what happened, and leads on", async ({
  page,
  context,
}) => {
  await takeModel(context);
  const [key, code] = await generated(
    "No window",
    fc.tuple(keysOf("OpenRouter"), codes),
  );
  await playSignIn(context, "OpenRouter", { key, code, answers: [] });
  await page.goto("/settings?section=ai");
  // As in a browser that opens no window: the same tab goes there and back.
  await page.goto(
    (await signIn(page, "OpenRouter").getAttribute("href")) ?? "",
  );
  await expect(heading(page)).toHaveText("You're signed in with OpenRouter");
  expect(page.url()).not.toContain(code);
  await expect(model(page)).toHaveText("Free Models Router");
  await page.getByRole("link", { name: "Go on here" }).click();
  await expect(page).toHaveURL("/");
});

test("calling it off closes the window, and nobody is signed in", async ({
  page,
  context,
}) => {
  await takeModel(context);
  const [key, code] = await generated(
    "Called off",
    fc.tuple(keysOf("Hugging Face"), codes),
  );
  const sent = await playSignIn(context, "Hugging Face", {
    ...{ key, code, answers: [], returns: "access_denied" },
  });
  await page.goto("/settings?section=ai");
  await signedIn(page, "Hugging Face");
  await expect(signIn(page, "Hugging Face")).toBeVisible();
  expect(sent).toEqual([]);
});

test("a failure, or a link from elsewhere, is told and signs nobody in", async ({
  page,
  context,
}) => {
  await takeModel(context);
  const [key, code] = await generated(
    "Failed",
    fc.tuple(keysOf("OpenRouter"), codes),
  );
  const sent = await playSignIn(context, "OpenRouter", {
    ...{ key, code, answers: [], returns: "server_error" },
  });
  await page.goto("/settings?section=ai");
  const other = await pressed(page, "OpenRouter");
  await expect(heading(other)).toHaveText("The sign-in didn't work");
  await other.goto(`/signed-in?code=${code}&state=${code}`);
  await expect(other.getByRole("alert")).toContainText("did not start in this");
  await other.getByRole("link", { name: "Go to the settings" }).click();
  await expect(signIn(other, "OpenRouter")).toBeVisible();
  expect(sent).toEqual([]);
});

test("a provider can ask Fade's site who is asking", async ({
  request,
  baseURL,
}) => {
  const answer = await request.get("/.well-known/oauth-cimd");
  expect(answer.headers()["content-type"]).toContain("application/json");
  expect(await answer.json()).toMatchObject({
    client_id: new URL("/.well-known/oauth-cimd", baseURL).href,
    redirect_uris: [new URL("/signed-in", baseURL).href],
  });
});
