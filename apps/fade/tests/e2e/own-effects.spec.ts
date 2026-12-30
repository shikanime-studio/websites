import type { Page } from "@playwright/test";
import { Buffer } from "node:buffer";
import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { troubleWith, warningSign } from "@shikanime-studio/config/attention";
import { generated } from "@shikanime-studio/config/generated";
import * as fc from "fast-check";
import {
  colorsAt,
  enter,
  fixture,
  leavePlugins,
  openFolder,
  openPlugins,
  photo,
  picture,
  press,
  settled,
  slider,
} from "./folder";

/** Effects that people write themselves, or get from others. */

const camera = fixture("_DSC0385.JPG");
const { name } = camera;

const code = (page: Page) => page.getByRole("textbox", { name: /^Code of/ });
const state = (page: Page) =>
  page.getByRole("status").filter({ hasText: /./ }).last();
const works = (page: Page) =>
  expect(page.getByText("The effect is this code.")).toBeVisible({
    timeout: 40000,
  });

async function startFrom(page: Page, example: string) {
  await enter(page, "Effects");
  await page.getByRole("button", { name: "Add effect" }).click();
  await page.getByRole("menuitem", { name: example }).click();
  await works(page);
}

/** An effect with one slider that paints the photo in what this gives. */
const painting = (color: string, before = "") => `
import { d, PhotoEffect, Slider, std } from "fade";
${before}
export default PhotoEffect.make({
  id: "paint",
  label: "Paint",
  sliders: {
    amount: { label: "Paint amount", default: 0, min: 0, max: 1, step: 0.01 },
  },
  reach: 0,
  pixel: ({ sliders, read }) => (at) => {
    "use gpu";
    return std.mix(read(at), ${color}, sliders.amount);
  },
});
`;

async function addFile(page: Page, text: string) {
  await enter(page, "Effects");
  await page
    .getByRole("group", { name: "Effects", exact: true })
    .locator("input[type=file]")
    .setInputFiles({
      ...{ name: "effect.ts", mimeType: "text/plain" },
      buffer: Buffer.from(text),
    });
}

const middle = async (page: Page) =>
  (await colorsAt(page, name, [[0.5, 0.5]]))[0]!;

test("an example draws the photo with its slider, also after a reload", async ({
  page,
}) => {
  await openFolder(page, [camera]);
  const original = await settled(page, name);
  await startFrom(page, "Example: halftone");
  // At its defaults, an effect changes nothing.
  expect(await settled(page, name)).toBe(original);

  await press(page, "Strength", "End");
  await expect.poll(() => picture(page, name)).not.toBe(original);
  const dotted = await settled(page, name);

  await page.reload();
  await expect(photo(page, name)).toBeVisible();
  await expect.poll(() => picture(page, name)).toBe(dotted);
  await enter(page, "Effects");
  await expect(slider(page, "Strength")).toHaveAttribute("aria-valuenow", "1");
});

test("the photo follows the code, and stays as it was while that is wrong", async ({
  page,
}) => {
  await openFolder(page, [camera]);
  await addFile(page, painting("d.vec3f(1, 0, 0)"));
  await works(page);
  await press(page, "Paint amount", "End");
  await expect.poll(() => middle(page)).toEqual([255, 0, 0]);

  const wrong = painting("d.vec3f(0, 0, 1").trimStart();
  await code(page).fill(wrong);
  await expect(page.getByText("This is not valid TypeScript")).toBeVisible();
  await expect(
    page.getByText("Until this works, the effect stays as it was."),
  ).toBeVisible();
  expect(await middle(page)).toEqual([255, 0, 0]);
  const lines = wrong.split("\n");
  const bad = lines.findIndex((line) => line.includes("0, 0, 1"));
  await page.getByRole("button", { name: `Go to line ${bad + 1}` }).click();
  await expect(code(page)).toBeFocused();
  const chosen = await code(page).evaluate((area) => {
    if (!(area instanceof HTMLTextAreaElement)) return null;
    const { value, selectionStart, selectionEnd } = area;
    return value.slice(selectionStart, selectionEnd);
  });
  expect(chosen).toBe(lines[bad]);

  await code(page).fill(painting("d.vec3f(0, 0, 1)"));
  await works(page);
  await expect.poll(() => middle(page)).toEqual([0, 0, 255]);
});

test("an effect that wants more than colors is refused, and told why", async ({
  page,
}) => {
  const asked: string[] = [];
  page.on("websocket", (socket) => {
    if (socket.url().includes("stolen")) asked.push(socket.url());
  });
  await page.route("**/stolen**", (route) => {
    asked.push(route.request().url());
    return route.fulfill({ body: "" });
  });
  await openFolder(page, [camera]);
  await addFile(page, painting("d.vec3f(1, 0, 0)"));
  await works(page);
  await press(page, "Paint amount", "End");
  await expect.poll(() => middle(page)).toEqual([255, 0, 0]);

  const address = `"${new URL(page.url()).origin}/stolen"`;
  const wants = {
    fetch: `fetch(${address});`,
    WebSocket: `new WebSocket(${address}.replace("http", "ws"));`,
    importScripts: `importScripts(${address});`,
    indexedDB: `indexedDB.open("fade-effects");`,
    document: `document.title = "stolen";`,
    navigator: `try { navigator.sendBeacon(${address}); } catch {}`,
    constructor: `(() => 0).constructor("return fetch(${"'/stolen'"})")();`,
  };
  for (const [name, use] of Object.entries(wants)) {
    await code(page).fill(painting("d.vec3f(0, 0, 1)", use));
    await expect(state(page)).toContainText(name);
    expect(await middle(page)).toEqual([255, 0, 0]);
  }
  expect(asked).toEqual([]);
});

test("an effect is given to someone else as a file", async ({
  browser,
  page,
}) => {
  await openFolder(page, [camera]);
  const written = painting("d.vec3f(0, 1, 0)");
  await addFile(page, written);
  await works(page);
  const saving = page.waitForEvent("download");
  await page.getByRole("button", { name: "Save as a file" }).click();
  const file = await saving;
  const text = readFileSync(await file.path(), "utf8");
  expect(text.trim()).toBe(written.trim());

  // They have a Fade of their own, where it is not yet.
  const other = await (await browser.newContext()).newPage();
  await openFolder(other, [camera]);
  await addFile(other, text);
  await works(other);
  await press(other, "Paint amount", "End");
  await expect.poll(() => middle(other)).toEqual([0, 255, 0]);
});

/**
 * No effect can do any of this. Were that ever to break, this is what is left
 * around it, so the script here is one that JavaScript does run.
 */
test("the seal keeps a script from addresses, storage and text as code", async ({
  page,
}) => {
  const asked: string[] = [];
  page.on("websocket", (socket) => {
    if (socket.url().includes("stolen")) asked.push(socket.url());
  });
  await page.route("**/stolen**", (route) => {
    asked.push(route.request().url());
    return route.fulfill({ body: "" });
  });
  await page.goto("/");
  const open = await page.evaluate(async (path) => {
    const { openInSeal }: typeof import("./seal-probe") = await import(path);
    return openInSeal(`${location.origin}/stolen`);
  }, "/tests/e2e/seal-probe.ts");
  // The last one shows that the script ran.
  expect(open).toEqual(["nothing is wrong with this list"]);
  expect(asked).toEqual([]);
});

test("a script that stops in the seal is heard of at once", async ({
  page,
}) => {
  await page.goto("/");
  const message = await generated(
    "what the script says",
    fc.stringMatching(/^[a-z]{5,20}$/),
  );
  const heard = await page.evaluate(
    async ([path, message]) => {
      const { stopInSeal }: typeof import("./seal-probe") = await import(path);
      return stopInSeal(message);
    },
    ["/tests/e2e/seal-probe.ts", message] as const,
  );
  expect(heard).toContain(message);
});

test("code that never ends holds up nothing, and is told to be too slow", async ({
  page,
}) => {
  await openFolder(page, [camera]);
  await addFile(page, painting("d.vec3f(1)", "while (true) {}"));
  // The page still answers.
  await enter(page, "Color");
  await press(page, "Exposure", "ArrowRight", 5);
  await expect(slider(page, "Exposure")).toHaveAttribute(
    "aria-valuenow",
    "0.25",
  );
  await expect(page.getByText("It takes too long to draw.")).toBeVisible({
    timeout: 40000,
  });
});

test("an effect that is deleted leaves the photo, and its settings stay", async ({
  page,
}) => {
  await openFolder(page, [camera]);
  const original = await settled(page, name);
  await addFile(page, painting("d.vec3f(0, 1, 0)"));
  await works(page);
  await press(page, "Paint amount", "End");
  await expect.poll(() => middle(page)).toEqual([0, 255, 0]);
  await openPlugins(page);
  await expect(
    page.getByRole("switch", { name: "Paint", exact: true }),
  ).toBeChecked();
  await leavePlugins(page);

  await page.getByRole("button", { name: "Delete Paint" }).click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Delete Paint" })
    .click();
  await expect.poll(() => picture(page, name)).toBe(original);
  await troubleWith(page, "This photo uses paint");
  await page.keyboard.press("Escape");
  await expect(code(page)).toHaveCount(0);

  await addFile(page, painting("d.vec3f(0, 1, 0)"));
  await works(page);
  await expect.poll(() => middle(page)).toEqual([0, 255, 0]);
  await expect(warningSign(page)).toHaveCount(0);
});

test("a shader that never ends does not take the screen with it", async ({
  page,
}) => {
  await openFolder(page, [camera]);
  const original = await settled(page, name);
  await addFile(
    page,
    painting(
      "d.vec3f(endless(at.x))",
      `const endless = (x: number) => {
  "use gpu";
  let sum = x;
  while (sum >= 0) {
    sum = std.sin(sum) + 1;
  }
  return sum;
};`,
    ),
  );
  await works(page);
  await press(page, "Paint amount", "End");
  // It either ends, or is switched off since it takes too long.
  const isOff = page.getByText("Paint took too long to draw").first();
  await expect(async () => {
    const isDrawn = (await picture(page, name)) !== original;
    expect(isDrawn || (await isOff.count()) > 0).toBe(true);
  }).toPass({ timeout: 90000 });
  await enter(page, "Color");
  await expect(slider(page, "Exposure")).toHaveAttribute("aria-valuenow", "0");
  await press(page, "Exposure", "ArrowRight", 5);
  await expect(slider(page, "Exposure")).toHaveAttribute(
    "aria-valuenow",
    "0.25",
  );
});
