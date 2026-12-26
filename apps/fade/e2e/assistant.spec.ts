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
import { fixture, openFolder, photo, press, versions } from "./folder";

/** An assistant app, as far as Fade can tell: it starts the program and asks. */

const folder = fileURLToPath(
  new URL("../../../packages/fade-mcp", import.meta.url),
);
const names = ["_DSC0385.JPG", "_DSC0455.JPG"] as const;

interface Result {
  readonly isError?: boolean;
  readonly content: Array<{ type: string; text?: string; data?: string }>;
  /** What the test reads of an answer: each tool fills in a part of it. */
  readonly structuredContent?: {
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

test("an assistant looks at photos once the user lets it, until stopped", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await openFolder(page, names.map(fixture));
  await press(page, "Exposure", "ArrowRight", 4);
  await expect(versions(page)).toHaveCount(2);

  // Before that it only learns what to tell the user.
  const refused = await call("list_photos");
  expect(refused.isError).toBe(true);
  const code = /(?:[0-9A-Z]{4}-){3}[0-9A-Z]{4}/.exec(
    refused.content[0]!.text!,
  )![0];

  await page.getByRole("button", { name: "Settings" }).click();
  await page.getByLabel("Code from the assistant").fill(code);
  await page.getByRole("button", { name: "Connect", exact: true }).click();
  await expect(page.getByText("Connected", { exact: true })).toBeVisible();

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
    overlays: [{ id: "global", modules: { light: { exposure: 0.2 } } }],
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
  await expect(photo(page, names[0])).toBeVisible();

  await call("show_photo", { photo: names[1] });
  await expect(photo(page, names[1])).toBeVisible({ timeout: 20_000 });

  // It goes on after a refresh, and not after it is stopped.
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Assistant connected" }),
  ).toBeVisible({ timeout: 20_000 });
  expect((await call("list_photos")).isError).toBe(false);
  await page.getByRole("button", { name: "Stop" }).click();
  await expect(
    page.getByRole("button", { name: "Assistant connected" }),
  ).toBeHidden();
  expect((await call("list_photos")).isError).toBe(true);
});

test("another code connects nothing, and the user is told", async ({
  page,
}) => {
  await page.goto("/?modal=settings");
  await page.getByLabel("Code from the assistant").fill("0000-0000-0000-0000");
  await page.getByRole("button", { name: "Connect", exact: true }).click();
  await expect(page.getByText("The assistant has another code.")).toBeVisible();
  expect((await call("list_photos")).isError).toBe(true);
});
