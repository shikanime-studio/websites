import type { Page } from "@playwright/test";
import type { ChildProcessWithoutNullStreams } from "node:child_process";
import { Buffer } from "node:buffer";
import { execFileSync, spawn } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import process from "node:process";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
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
} from "./folder";

/** An assistant app, as far as Fade can tell: it starts the program and asks. */

const folder = fileURLToPath(
  new URL("../../../../packages/fade-mcp", import.meta.url),
);
const names = ["_DSC0385.JPG", "_DSC0455.JPG"] as const;

interface Result {
  readonly isError?: boolean;
  readonly content: Array<{ type: string; text?: string; data?: string }>;
  /** What the test reads of an answer: each tool fills in a part of it. */
  readonly structuredContent?: {
    readonly version?: { id: string; label: string };
    readonly versions?: Array<{ id: string }>;
    readonly preview?: { width: number; height: number };
  };
}

let program: ChildProcessWithoutNullStreams;
let request: (method: string, params: object) => Promise<unknown>;

test.beforeAll(async () => {
  execFileSync("pnpm", ["run", "build"], { cwd: folder });
  program = spawn(process.execPath, [join(folder, "dist/fade-mcp.js")], {
    env: {
      ...process.env,
      FADE_ORIGIN: "http://localhost:3000",
      XDG_CONFIG_HOME: mkdtempSync(join(tmpdir(), "fade-mcp-")),
    },
  });
  const waiting = new Map<number, (result: unknown) => void>();
  createInterface({ input: program.stdout }).on("line", (line) => {
    const { id, result } = JSON.parse(line) as { id: number; result: unknown };
    waiting.get(id)?.(result);
  });
  let last = 0;
  const say = (message: object) =>
    program.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", ...message })}\n`);
  request = (method, params) =>
    new Promise((resolve) => {
      const id = ++last;
      waiting.set(id, resolve);
      say({ id, method, params });
    });
  await request("initialize", {
    protocolVersion: "2025-06-18",
    capabilities: {},
    clientInfo: { name: "claude", title: "Claude", version: "1" },
  });
  say({ method: "notifications/initialized" });
});

test.afterAll(() => {
  program.kill();
});

const call = (name: string, input: object = {}) =>
  request("tools/call", { name, arguments: input }) as Promise<Result>;

/** The names of the tools that the assistant has now. */
const offered = async () => {
  const { tools } = (await request("tools/list", {})) as {
    tools: Array<{ name: string }>;
  };
  return tools.map(({ name }) => name);
};

/** Tries to look, and enters the code that the assistant shows then. */
async function connect(page: Page, may: "Look only" | "Look and edit") {
  const refused = await call("list_photos");
  expect(refused.isError).toBe(true);
  const code = /(?:[0-9A-Z]{4}-){3}[0-9A-Z]{4}/.exec(
    refused.content[0]!.text!,
  )![0];
  await openSettings(page);
  await page.getByRole("radio", { name: may }).click();
  await page.getByLabel("Code from the assistant").fill(code);
  await page.getByRole("button", { name: "Connect", exact: true }).click();
  await expect(page.getByText("Connected", { exact: true })).toBeVisible();
}

const expose = (value: number) => ({
  ...{ _tag: "adjust", layer: "global", module: "light" },
  ...{ param: "exposure", value },
});

test("an assistant looks at photos once the user lets it, until stopped", async ({
  page,
}) => {
  await openFolder(page, names.map(fixture));
  await press(page, "Exposure", "ArrowRight", 4);
  await expect(versions(page)).toHaveCount(2);

  // Before that it only learns what to tell the user.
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
  await expect(page.getByText("Connected. Claude: List photos")).toBeVisible();

  const { structuredContent: details } = await call("get_photo", {
    photo: names[0],
  });
  expect(details).toMatchObject({
    camera: { make: "SONY" },
    steps: [
      { id: "global", modules: {} },
      { name: "Exposure", modules: { light: { exposure: 0.2 } } },
    ],
    versions: [{ label: "Exposure 0.20" }, { label: "Original" }],
  });
  const original = details!.versions![1]!.id;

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
  expect(before.structuredContent!.preview).toEqual(
    now.structuredContent!.preview,
  );
  expect(before.content[0]!.data).not.toBe(now.content[0]!.data);

  // A photo that is not on screen, and only a part of it.
  const part = await call("view_photo", {
    photo: names[1],
    longEdge: 200,
    area: { left: 0.5, top: 0.5, width: 0.5, height: 0.5 },
  });
  const { width, height } = part.structuredContent!.preview!;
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

  // It goes on after a refresh, and not after it is stopped.
  await page.reload();
  const connected = page.getByRole("link", { name: "Assistant connected" });
  await expect(connected).toBeVisible();
  expect((await call("list_photos")).isError).toBe(false);
  await connected.click();
  await page.getByRole("button", { name: "Stop" }).click();
  await leaveSettings(page);
  await expect(connected).toBeHidden();
  expect((await call("list_photos")).isError).toBe(true);
});

test("an assistant edits, and the user undoes it or saves the result", async ({
  page,
}) => {
  await openFolder(page, names.map(fixture));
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
  const base = known.structuredContent!.versions![0]!.id;
  const label = "Brighter face";
  const edited = await call("edit_photo", {
    ...{ photo: onScreen, base, label, commands },
  });
  expect(edited.structuredContent).toMatchObject({ version: { label } });
  await expect(versions(page)).toHaveCount(3);
  await expect(
    page.getByRole("button", { name: `Claude: ${label}`, exact: true }),
  ).toBeVisible();
  // What it did to the whole photo is not mixed with what the user did.
  const step = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await expect(slider(page, "Exposure")).toHaveAttribute(
    "aria-valuenow",
    "0.2",
  );
  await step("Global").click();
  await expect(slider(page, "Exposure")).toHaveAttribute("aria-valuenow", "1");
  const after = await call("view_photo", small);
  expect(after.content[0]!.data).not.toBe(plain.content[0]!.data);

  // The user takes it back in one go, and it stays in the history.
  await page.getByRole("button", { name: "Undo Claude's edits" }).click();
  await expect(versions(page)).toHaveCount(3);
  await expect(versions(page).nth(1)).toHaveAttribute("aria-current", "true");
  await expect(slider(page, "Exposure")).toHaveAttribute("aria-valuenow", "0");
  await step("Exposure").click();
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
  expect(Object.keys(files)).toHaveLength(4);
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
  await openFolder(page, names.map(fixture));
  await connect(page, "Look and edit");
  await expect.poll(offered).toContain("adjust_light");

  const edited = await call("adjust_light", {
    photo: names[0],
    settings: { exposure: value },
  });
  expect(edited.isError).toBe(false);
  await expect(page.getByText("Connected. Claude: Light")).toBeVisible();

  // One that is off is no longer offered, and says why when it is asked for.
  await page.getByRole("link", { name: "Manage plugins" }).click();
  const light = page.getByRole("switch", { name: "Light", exact: true });
  await light.click();
  await expect(light).not.toBeChecked();
  await expect.poll(offered).not.toContain("adjust_light");
  await light.click();
  await expect.poll(offered).toContain("adjust_light");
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
  await openFolder(page, names.map(fixture));
  await connect(page, "Look only");
  await page.getByRole("link", { name: "Manage plugins" }).click();
  const tools = page.getByRole("group", { name: "Assistant plugins" });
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

test("stopping an assistant is not undone by the same press", async ({
  page,
}) => {
  await page.goto("/");
  await connect(page, "Look only");
  await page.getByRole("button", { name: "Stop" }).click();
  await expect(
    page.getByRole("button", { name: "Connect", exact: true }),
  ).toBeVisible();
  expect((await call("list_photos")).isError).toBe(true);
});

test("on a narrow phone, a connected assistant takes the place of asking", async ({
  page,
}) => {
  await openFolder(page, [fixture(names[0])]);
  await connect(page, "Look only");
  await call("list_photos");
  await leaveSettings(page);
  await page.setViewportSize({ width: 320, height: 640 });
  const header = page.getByRole("banner");
  await expect(
    header.getByRole("link", { name: "Assistant connected" }),
  ).toBeVisible();
  await expect(
    header.getByRole("button", { name: "Ask for an edit" }),
  ).toHaveCount(0);
  await expect(header.getByRole("button", { name: "Versions" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
});

test("another code connects nothing, and the user is told", async ({
  page,
}) => {
  await page.goto("/settings");
  await page.getByLabel("Code from the assistant").fill("0000-0000-0000-0000");
  await page.getByRole("button", { name: "Connect", exact: true }).click();
  await expect(page.getByText("The assistant has another code.")).toBeVisible();
  expect((await call("list_photos")).isError).toBe(true);
});
