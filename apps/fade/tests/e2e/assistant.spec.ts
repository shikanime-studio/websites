import type { Page } from "@playwright/test";
import type { Assistant } from "@shikanime-studio/companion/testings/assistant";
import { Buffer } from "node:buffer";
import { expect, test } from "@playwright/test";
import { startAssistant } from "@shikanime-studio/companion/testings/assistant";
import {
  rememberProgram,
  shareKey,
  takeAccessBack,
} from "@shikanime-studio/config/connected-assistant";
import { generated } from "@shikanime-studio/config/generated";
import { Schema } from "effect";
import * as fc from "fast-check";
import {
  fixture,
  leavePlugins,
  leaveSettings,
  openFolder,
  openSettings,
  photo,
  press,
  select,
  slider,
  versions,
} from "../testings/folder";
import { lighterModule, openModule } from "../testings/live";

const names = ["_DSC0385.JPG", "_DSC0455.JPG"] as const;

/** What the tests read of an answer: each tool fills in a part of it. */
const Details = Schema.Struct({
  version: Schema.optionalKey(
    Schema.Struct({ id: Schema.String, label: Schema.String }),
  ),
  versions: Schema.optionalKey(
    Schema.Array(Schema.Struct({ id: Schema.String })),
  ),
  preview: Schema.optionalKey(
    Schema.Struct({ width: Schema.Finite, height: Schema.Finite }),
  ),
});
const readDetails = Schema.decodeUnknownSync(Details);

let assistant: Assistant;

test.beforeAll(async () => {
  assistant = await startAssistant("fade");
});

test.afterAll(() => assistant.stop());

const call = (tool: string, input?: object) => assistant.call(tool, input);

/** The same, for what a test goes on with. */
const detailsOf = ({ structuredContent }: Awaited<ReturnType<typeof call>>) =>
  readDetails(structuredContent);

const offered = () => assistant.offered();

/** Opens photos in a browser that the program of the assistant knows. */
async function openPhotos(page: Page, files: readonly string[]) {
  await rememberProgram(page, assistant);
  await openFolder(page, files.map(fixture));
}

/** Says what the assistant may do, once it is there. */
async function connect(page: Page, may: "Look only" | "Look and edit") {
  await openSettings(page, "ai");
  await page
    .getByRole("link", { name: "Connect Claude or another app" })
    .click();
  await page.getByRole("radio", { name: may }).click();
  await expect(page.getByText("Connected on this computer")).toBeVisible();
}

const expose = (value: number) => ({
  ...{ _tag: "adjust", layer: "global", module: "light" },
  ...{ param: "exposure", value },
});

test("an assistant looks at photos once it is let in, until that is taken back", async ({
  page,
}) => {
  // Before that it only learns what to tell the user.
  const refused = await call("list_photos");
  expect(refused.isError).toBe(true);
  expect(refused.content[0]!.text).toContain("#computer");

  await openPhotos(page, names);
  await press(page, "Exposure", "ArrowRight", 4);
  await expect(versions(page)).toHaveCount(2);
  await connect(page, "Look only");

  const { structuredContent: list } = await call("list_photos");
  expect(list).toMatchObject({
    folder: "shoot",
    total: 2,
    photos: [
      { id: names[0], isEdited: true, isOnScreen: true },
      { id: names[1], isEdited: false, isOnScreen: false },
    ],
  });
  await expect(
    page.getByText("Claude, on this computer: List photos"),
  ).toBeVisible();

  const { structuredContent: details } = await call("get_photo", {
    photo: names[0],
  });
  expect(details).toMatchObject({
    camera: { make: "SONY" },
    steps: [{ id: "global", modules: { light: { exposure: 0.2 } } }],
    versions: [{ label: "Exposure 0.20" }, { label: "Original" }],
  });
  const original = readDetails(details).versions![1]!.id;

  // It sees the edits, and what the photo was without them.
  const now = await call("view_photo", { photo: names[0], longEdge: 256 });
  expect(now.content[0]).toMatchObject({
    type: "image",
    mimeType: "image/jpeg",
  });
  const head = Buffer.from(now.content[0]!.data!, "base64").subarray(0, 2);
  expect(head.toString("hex")).toBe("ffd8");
  const before = await call("view_photo", {
    ...{ photo: names[0], longEdge: 256 },
    version: original,
  });
  expect(detailsOf(before).preview).toEqual(detailsOf(now).preview);
  expect(before.content[0]!.data).not.toBe(now.content[0]!.data);

  // A photo that is not on screen, and only a part of it.
  const part = await call("view_photo", {
    photo: names[1],
    longEdge: 200,
    area: { left: 0.5, top: 0.5, width: 0.5, height: 0.5 },
  });
  const { width, height } = detailsOf(part).preview!;
  // A part covers whole pixels, so it may be one larger.
  expect(Math.abs(Math.max(width, height) - 200)).toBeLessThanOrEqual(1);
  await leaveSettings(page);
  await expect(photo(page, names[0])).toBeVisible();

  const edit = { photo: names[1], commands: [expose(0.5)] };
  const denied = await call("edit_photo", edit);
  expect(denied.isError).toBe(true);
  expect(denied.content[0]!.text).toContain("Look and edit");

  await call("show_photo", { photo: names[1] });
  await expect(photo(page, names[1])).toBeVisible();

  // It goes on after a refresh, and not once the access is taken back.
  await page.reload();
  const connected = page.getByRole("link", { name: "Assistant connected" });
  await expect(connected).toBeVisible();
  expect((await call("list_photos")).isError).toBe(false);
  await takeAccessBack(page);
  await expect(connected).toBeHidden();
  expect((await call("list_photos")).isError).toBe(true);
});

test("an assistant edits, and the user undoes it or saves the result", async ({
  page,
}) => {
  await openPhotos(page, names);
  await press(page, "Exposure", "ArrowRight", 4);
  await expect(versions(page)).toHaveCount(2);
  await connect(page, "Look and edit");
  await leaveSettings(page);

  // Trying an edit shows it to the assistant, and leaves no trace.
  const [onScreen, other] = names;
  const small = { photo: onScreen, longEdge: 128 };
  const plain = await call("view_photo", small);
  const tried = await call("view_photo", { ...small, commands: [expose(1)] });
  expect(tried.content[0]!.data).not.toBe(plain.content[0]!.data);
  await expect(versions(page)).toHaveCount(2);

  // It has to know what the user did before it can add to it.
  const commands = [
    expose(1),
    { _tag: "addSplit", id: "split", branches: ["left", "right"] },
    { _tag: "addLayer", kind: "radial", id: "face", after: "left" },
    { ...expose(0.5), layer: "face" },
  ];
  const blind = await call("edit_photo", { photo: onScreen, commands });
  expect(blind.content[0]!.text).toContain("get_photo");
  const known = await call("get_photo", { photo: onScreen });
  const base = detailsOf(known).versions![0]!.id;
  const label = "Brighter face";
  const edited = await call("edit_photo", {
    ...{ photo: onScreen, base, label, commands },
  });
  expect(edited.structuredContent).toMatchObject({ version: { label } });
  await expect(versions(page)).toHaveCount(3);
  await expect(
    page.getByRole("button", { name: `Claude: ${label}`, exact: true }),
  ).toBeVisible();
  // It asked for the same thing as the user, which is in the same step.
  const step = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await step("Global").click();
  await expect(slider(page, "Exposure")).toHaveAttribute("aria-valuenow", "1");
  const after = await call("view_photo", small);
  expect(after.content[0]!.data).not.toBe(plain.content[0]!.data);

  // The user takes it back in one go, and it stays in the history.
  await page.getByRole("button", { name: "Undo Claude's edits" }).click();
  await expect(versions(page)).toHaveCount(3);
  await expect(versions(page).nth(1)).toHaveAttribute("aria-current", "true");
  await expect(slider(page, "Exposure")).toHaveAttribute(
    "aria-valuenow",
    "0.2",
  );
  await expect(
    page.getByRole("button", { name: "Undo Claude's edits" }),
  ).toBeHidden();

  // A photo that is not on screen has its edits when it is opened.
  await call("copy_edits", { from: onScreen, to: [other] });
  await select(page, other);
  await expect(photo(page, other)).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Claude: Paste edits", exact: true }),
  ).toBeVisible();

  // Files are only saved when the user says so, and none is replaced.
  await call("export_photos", { photos: names, format: "jpeg", longEdge: 200 });
  const dialog = page.getByRole("dialog", { name: "Claude wants to save" });
  await expect(dialog.getByText(onScreen)).toBeVisible();
  await dialog.getByRole("button", { name: "Save", exact: true }).click();
  await expect(dialog.getByText("Saved 2 photos.")).toBeVisible({
    timeout: 60_000,
  });
  const files = await page.evaluate(async () => {
    const root = await navigator.storage.getDirectory();
    const folder = await root.getDirectoryHandle("shoot");
    const sizes: Record<string, number> = {};
    for await (const handle of folder.values()) {
      if (handle.kind !== "file") continue;
      sizes[handle.name] = (await handle.getFile()).size;
    }
    return sizes;
  });
  const originals = names.map((name) => [name, fixture(name).bytes.length]);
  expect(files).toMatchObject(Object.fromEntries(originals));
  // Fade puts a file of its own beside a photo once its edits rest.
  const others = Object.keys(files).filter((name) => !name.endsWith(".tif"));
  expect(others).toHaveLength(4);
  await dialog.getByRole("button", { name: "Done" }).click();
  await expect(dialog).toBeHidden();
});

test("an assistant moves the sliders of a module with its own tool", async ({
  page,
}) => {
  const steps = await generated(
    "how many steps brighter",
    fc.integer({ min: 1, max: 20 }),
  );
  const value = steps / 20;
  await openPhotos(page, names);
  await connect(page, "Look and edit");
  await expect.poll(offered).toContain("fade_adjust_light");

  const edited = await call("adjust_light", {
    photo: names[0],
    settings: { exposure: value },
  });
  expect(edited.isError).toBe(false);
  await expect(page.getByText("Claude, on this computer: Light")).toBeVisible();

  // One that is off is no longer offered, and says why when it is asked for.
  await page.getByRole("link", { name: "Modules", exact: true }).click();
  const light = page.getByRole("switch", { name: "Light", exact: true });
  await light.click();
  await expect(light).not.toBeChecked();
  await expect.poll(offered).not.toContain("fade_adjust_light");
  await light.click();
  await expect.poll(offered).toContain("fade_adjust_light");
  await leavePlugins(page);
  await expect(slider(page, "Exposure")).toHaveAttribute(
    "aria-valuenow",
    `${value}`,
  );
  await page.getByRole("button", { name: "Undo Claude's edits" }).click();
  await expect(slider(page, "Exposure")).toHaveAttribute("aria-valuenow", "0");
});

test("what is switched off is refused, until it is on again", async ({
  page,
}) => {
  await openPhotos(page, names);
  await connect(page, "Look only");
  await page.getByRole("link", { name: "Modules", exact: true }).click();
  const tools = page.getByRole("list", { name: "Modules" });
  const show = tools.getByRole("switch", { name: "Show a photo" });
  await expect(show).toBeChecked();
  // The others are no use without it.
  await expect(tools.getByRole("switch", { name: "List photos" })).toBeHidden();

  await show.click();
  await expect(show).not.toBeChecked();
  const refused = await call("show_photo", { photo: names[1] });
  expect(refused.isError).toBe(true);
  expect(refused.content[0]!.text).toContain("switched show_photo off");
  expect((await call("list_photos")).isError).toBe(false);

  await show.click();
  await expect(show).toBeChecked();
  expect((await call("show_photo", { photo: names[1] })).isError).toBe(false);
  await leavePlugins(page);
  await expect(photo(page, names[1])).toBeVisible();
});

test("on a narrow phone, there is room for a connected assistant too", async ({
  page,
}) => {
  await openPhotos(page, [names[0]]);
  await connect(page, "Look only");
  await call("list_photos");
  await leaveSettings(page);
  await page.setViewportSize({ width: 320, height: 640 });
  const header = page.getByRole("banner");
  await expect(
    header.getByRole("link", { name: "Assistant connected" }),
  ).toBeVisible();
  for (const name of ["Versions", "Search"])
    await expect(
      header.getByRole("button", { name, exact: true }),
    ).toBeInViewport({ ratio: 1 });
  await expect(header.getByRole("button", { name: "Sign in" })).toBeInViewport({
    ratio: 1,
  });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
});

test("the program of another person connects nothing, and the user is told", async ({
  page,
}) => {
  const key = await generated(
    "the key of somebody else",
    fc.stringMatching(/^[0-9a-f]{64}$/),
  );
  await shareKey(page, { key });
  await page.goto("/settings?section=assistant#computer");
  await expect(page.getByText("signed in to another account")).toBeVisible();
  const refused = await call("list_photos");
  expect(refused.isError).toBe(true);
  expect(refused.content[0]!.text).toContain("sign in again");
});

test("without an account, programs on the computer are out of reach", async ({
  page,
}) => {
  await shareKey(page, null);
  await page.goto("/settings?section=assistant");
  await expect(page.getByText("Sign in first")).toBeVisible();
});

test("an assistant uses the tool of a module once the user allows it", async ({
  page,
}) => {
  const words = fc.stringMatching(/^[A-Z][a-z]{3,9} [a-z]{3,9}$/);
  const [label, hint] = await generated("Tool", fc.tuple(words, words));
  const tool = "module_trial_lighter";
  await rememberProgram(page, assistant);
  await openModule(page, lighterModule({ label, hint }));
  await expect(
    page.getByRole("heading", { name: label, exact: true }),
  ).toBeVisible({ timeout: 60000 });
  await openFolder(page, [fixture(names[0])]);
  await connect(page, "Look and edit");
  await leaveSettings(page);

  const first = call(tool, { much: 1 });
  const question = page.getByRole("dialog").getByRole("group", {
    name: `Let ${label} change how your photos are edited?`,
  });
  await question.getByRole("button", { name: "Only this time" }).click();
  expect((await first).structuredContent).toEqual({
    ...{ module: label, said: "Lighter by 1" },
  });
  await expect(question).toHaveCount(0);
  await expect(versions(page)).toHaveCount(2);
  const wrong = await call(tool, { much: 3 });
  expect(wrong.isError).toBe(true);
  await expect(versions(page)).toHaveCount(2);
});
