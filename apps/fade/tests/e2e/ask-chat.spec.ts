import type { BrowserContext, Page } from "@playwright/test";
import type { Answer } from "../testings/browser-model";
import type { Sent } from "../testings/provider";
import { Buffer } from "node:buffer";
import { expect, test } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import * as fc from "fast-check";
import { answer, ask, bar, field } from "../testings/ask";
import { giveModel, takeModel } from "../testings/browser-model";
import {
  fixture,
  openAsk,
  openFolder,
  picture,
  select,
  settled,
} from "../testings/folder";
import { playSignIn, signedIn } from "../testings/provider";

/** Talking with the assistant: images, more photos, and what it may see. */

const camera = fixture("_DSC0385.JPG");
const words = fc.stringMatching(/^[A-Z][a-z]{3,9}( [a-z]{3,9}){1,3}$/);
const fourWords = fc.uniqueArray(words, { minLength: 4, maxLength: 4 });
const exposure = fc.integer({ min: 20, max: 80 }).map((cents) => cents / 100);
const access = fc.record({
  key: fc.stringMatching(/^[0-9a-f]{64}$/).map((rest) => `sk-or-v1-${rest}`),
  code: fc.stringMatching(/^[\w-]{20,40}$/),
});

const view: Answer = {
  calls: [{ tool: "view_photo", input: { photo: "on-screen" } }],
  say: "",
};
const say = (text: string): Answer => ({ calls: [], say: text });

/** What the model was asked, each time. */
const asksOf = (sent: ReadonlyArray<Sent>) =>
  sent.map(({ body }) => body).filter((body) => body.includes('"messages"'));
const imagesIn = (body: string | undefined) =>
  body?.match(/data:image\/jpeg;base64/g)?.length ?? 0;

const question = (page: Page) =>
  bar(page).getByRole("group", { name: "Let OpenRouter see your photos?" });

/** Opens the chat with a model at OpenRouter that sees. */
async function openWith(
  { page, context }: { page: Page; context: BrowserContext },
  answers: ReadonlyArray<Answer>,
  takes = ["text", "image"],
  models = ["Some model"],
) {
  await takeModel(context);
  const sent = await playSignIn(context, "OpenRouter", {
    ...(await generated("Access", access)),
    ...{ answers, takes, models },
  });
  await page.goto("/settings?section=ai");
  await signedIn(page, "OpenRouter");
  // The list, which says what the model takes.
  await page
    .getByRole("button", { name: "Model" })
    .or(page.getByRole("combobox", { name: "Model" }))
    .click();
  await page.getByRole("option", { name: "Some model" }).click();
  await openFolder(page, [camera]);
  await settled(page, camera.name);
  await openAsk(page);
  return sent;
}

const addImages = (page: Page, count: number) =>
  bar(page)
    .getByLabel("Add images")
    .and(page.locator("input"))
    .setInputFiles(
      Array.from({ length: count }, (_, at) => ({
        ...{ name: `like-${at}.jpg`, mimeType: "image/jpeg" },
        buffer: Buffer.from(camera.bytes),
      })),
    );

for (const [device, viewport] of [
  ["computer", { width: 1280, height: 800 }],
  ["phone", { width: 390, height: 780 }],
] as const) {
  test.describe(`on a ${device}`, () => {
    test.use({ viewport, hasTouch: device === "phone" });

    test("an image goes along, and the photo only once that is allowed", async ({
      page,
      context,
    }) => {
      const [[first = "", second = "", third = ""], value] = await generated(
        "Chat",
        fc.tuple(fourWords, exposure),
      );
      const edit = {
        calls: [{ tool: "adjust_light", input: { exposure: value } }],
        say: "",
      };
      const sent = await openWith({ page, context }, [
        ...[view, edit, say(second), view, say(third)],
      ]);
      const before = await picture(page, camera.name);
      await addImages(page, 1);
      const images = bar(page).getByRole("list", { name: "Added images" });
      await expect(images.getByRole("listitem")).toHaveCount(1);
      await ask(page, first);
      await expect(images).toHaveCount(0);

      await expect(question(page)).toBeVisible();
      await expect(question(page)).toBeInViewport({ ratio: 1 });
      expect(asksOf(sent).map(imagesIn)).toEqual([1]);
      expect(asksOf(sent).join()).not.toContain(camera.name);
      await question(page).getByRole("button", { name: "Allow" }).click();
      await expect(answer(page)).toContainText(second);
      await expect.poll(() => picture(page, camera.name)).not.toBe(before);
      expect(asksOf(sent).map(imagesIn)).toEqual([1, 2, 2]);

      // It is not asked again, and what was said before is known.
      await ask(page, third);
      await expect(answer(page)).toContainText(third);
      expect(asksOf(sent).at(-1)).toContain(first);
    });
  });
}

test("who says not now is not seen, and is asked again later", async ({
  page,
  context,
}) => {
  const [[first = "", second = "", third = ""]] = await generated(
    "Not now",
    fc.tuple(fourWords),
  );
  const list = { calls: [{ tool: "list_photos", input: {} }], say: "" };
  const sent = await openWith({ page, context }, [
    ...[view, list, say(second), view],
  ]);
  await ask(page, first);
  await question(page).getByRole("button", { name: "Not now" }).click();
  await expect(answer(page)).toContainText(second);
  await expect(question(page)).toHaveCount(0);
  await ask(page, third);
  await expect(question(page)).toBeVisible();
  await bar(page).getByRole("button", { name: "Stop" }).click();
  await expect(question(page)).toHaveCount(0);
  expect(asksOf(sent).map(imagesIn)).toEqual([0, 0, 0, 0]);
  expect(asksOf(sent).join()).not.toContain(camera.name);
});

test("a model that can't see takes no images, and says why", async ({
  page,
  context,
}) => {
  await openWith({ page, context }, [], ["text"]);
  const add = bar(page).getByRole("button", { name: "Add images" });
  await expect(add).toBeDisabled();
  await add.hover();
  await expect(page.getByRole("tooltip")).toHaveText(
    "This model can't look at images",
  );
});

test("no more images than one ask takes, and only images", async ({
  page,
  context,
}) => {
  await openWith({ page, context }, []);
  await addImages(page, 5);
  const images = bar(page).getByRole("list", { name: "Added images" });
  await expect(images.getByRole("listitem")).toHaveCount(4);
  await expect(bar(page).getByRole("alert")).toContainText("No more than 4");
  await images
    .getByRole("button", { name: /^Remove/ })
    .first()
    .click();
  await expect(images.getByRole("listitem")).toHaveCount(3);
  // Dropped on the chat, as the browser would open it otherwise.
  const data = await page.evaluateHandle(() => {
    const transfer = new DataTransfer();
    transfer.items.add(new File(["words"], "a.txt", { type: "text/plain" }));
    return transfer;
  });
  await field(page).dispatchEvent("drop", { dataTransfer: data });
  await expect(bar(page).getByRole("alert")).toContainText("as an image");
  await expect(images.getByRole("listitem")).toHaveCount(3);
});

test("the chat goes on with another photo, until a new one", async ({
  page,
}) => {
  const [[first = "", second = "", third = "", fourth = ""]] = await generated(
    "Goes on",
    fc.tuple(fourWords),
  );
  await giveModel(page, {
    ...{ state: "available", answers: [say(second), say(fourth)] },
  });
  const other = { ...camera, name: "other.jpg" };
  await openFolder(page, [camera, other]);
  await settled(page, camera.name);
  await openAsk(page);
  await ask(page, first);
  await expect(answer(page)).toContainText(second);
  await expect(answer(page)).toContainText("No photo was changed.");
  await select(page, other.name);
  await ask(page, third);
  await expect(answer(page)).toContainText(fourth);
  await expect(bar(page).getByRole("article")).toHaveCount(4);
  await bar(page).getByRole("button", { name: "New chat" }).click();
  await expect(bar(page).getByRole("article")).toHaveCount(0);
});

test("the model that answers is named, and another is taken in the chat", async ({
  page,
  context,
}) => {
  const [[first = "", second = "", third = "", fourth = ""]] = await generated(
    "Other model",
    fc.tuple(fourWords),
  );
  const long = "Other model with a name that has no room in a panel";
  const models = ["Some model", long];
  const sent = await openWith(
    { page, context },
    [say(second), say(fourth)],
    ["text"],
    models,
  );
  const model = bar(page)
    .getByRole("button", { name: "Model" })
    .or(bar(page).getByRole("combobox", { name: "Model" }));
  await expect(model).toContainText("Some model");
  await ask(page, first);
  await expect(answer(page)).toContainText(second);

  await model.click();
  await page.getByRole("option", { name: long }).click();
  await expect(model).toContainText(long);
  await expect(
    bar(page).getByRole("button", { name: "Ask", exact: true }),
  ).toBeInViewport({
    ratio: 1,
  });
  await ask(page, third);
  await expect(answer(page)).toContainText(fourth);
  expect(asksOf(sent).map((body) => JSON.parse(body).model)).toEqual([
    "some/some-model",
    `some/${long.toLowerCase().replaceAll(" ", "-")}`,
  ]);

  // It is the same choice as in the settings.
  await page.reload();
  await expect(model).toContainText(long);
});
