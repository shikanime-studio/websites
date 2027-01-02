import type { Page } from "@playwright/test";
import { Buffer } from "node:buffer";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { startAssistant } from "@shikanime-studio/companion/testings/assistant";
import { connectAssistant } from "@shikanime-studio/config/connected-assistant";
import {
  comeBack,
  invitation,
  offerInstall,
} from "@shikanime-studio/config/install-page";
import { connectionGone } from "@shikanime-studio/config/offline-tests";
import { shoot } from "@shikanime-studio/config/pictures";
import { openLook, settingsKey } from "@shikanime-studio/config/settings-page";
import { expectPointed, lookFor } from "@shikanime-studio/config/studio-search";
import { buildArw } from "@shikanime-studio/images/testings/arw";
import { ToolExample } from "@shikanime-studio/modules/writing";
import { assistantAddress } from "@shikanime-studio/sdk/assistants";
import { answer, ask, bar } from "../testings/ask";
import { giveModel, takeModel } from "../testings/browser-model";
import { button, listedPhoto } from "../testings/controls";
import { FakeDrive } from "../testings/drive";
import {
  addStep,
  choose,
  enter,
  enterLibrary,
  fixture,
  leavePlugins,
  openAsk,
  openFolder,
  openPanel,
  openPlugins,
  openSettings,
  press,
  search,
  select,
  settled,
  slider,
  tick,
  troubleshoot,
  versions,
  withChosen,
} from "../testings/folder";
import { openModule } from "../testings/live";
import { playSignIn, signedIn } from "../testings/provider";
import { slowDown } from "../testings/slow-drawing";
import { FakeSorties } from "../testings/sorties";
import { FakeStudio } from "../testings/studio";
import { expectSynced } from "../testings/sync";
import { FakeTransfert, linkButton, linkWindow } from "../testings/transfert";
import { anyTrouble } from "../testings/troubles";

/** The pictures of the news: those of every app, and Fade's own. */

const News = new URL(
  "../../../../packages/foundation/src/whats-new/",
  import.meta.url,
);
const FadeNews = new URL("../../whats-new/", import.meta.url);
const Wide = { width: 960, height: 600 };
/** Has the header of a phone, in the shape that the news give a picture. */
const Small = { width: 640, height: 400 };

/** A RAW file whose end is missing, with the whole JPEG inside. */
function cutRaw(jpeg: Uint8Array) {
  const [width, height] = [128, 96];
  const raw = buildArw({
    ...{ width, height, storage: "uncompressed", jpegs: [jpeg] },
    data: new Uint16Array(width * height).fill(2000),
  });
  return { name: "_DSC0456.ARW", bytes: raw.slice(0, -500) };
}

/** Opens the list behind the name of the app, once the page answers. */
async function openApps(page: Page) {
  await expect(async () => {
    await page
      .getByRole("banner")
      .getByRole("button", { name: "Fade: change app" })
      .click({ timeout: 2000 });
    await expect(page.locator("#studio-apps")).toBeVisible({ timeout: 1000 });
  }).toPass();
  await page.mouse.move(0, 0);
}

test("the invitation to install the app", async ({ page }) => {
  await page.setViewportSize(Small);
  await comeBack(page, "/projects");
  await offerInstall(page);
  await expect(invitation(page)).toBeVisible();
  await shoot(News, page, "to-install");
});

test("the address of an app for an assistant", async ({ page }) => {
  const assistant = await startAssistant("fade");
  await page.setViewportSize(Wide);
  await connectAssistant(page, assistant, { may: "Look and edit" });
  await expect(button(page, "Copy address")).toBeVisible();
  // This runs on a development server. People get the address of the real app.
  await page.getByText(/^http:.*\/mcp$/).evaluate((address, real) => {
    address.textContent = real;
  }, assistantAddress("https://fade.shikanime.studio"));
  await shoot(News, page, "assistant");
  await assistant.stop();
});

test("the theme and the language, behind the settings", async ({ page }) => {
  await page.setViewportSize(Small);
  await page.goto("/guide");
  await page.waitForLoadState("networkidle");
  await openLook(page);
  await shoot(News, page, "look");
});

test("the search, and where a found thing is", async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 500 });
  await page.goto("/guide");
  await page.waitForLoadState("networkidle");
  await lookFor(page, "notifications");
  await expectPointed(page, settingsKey(page), "marked");
  await page.mouse.move(0, 0);
  // The line slides to it.
  await page.waitForTimeout(500);
  await shoot(News, page, "search");
});

test("the guide and the news, apart from the apps", async ({ page }) => {
  await page.setViewportSize(Small);
  await page.goto("/guide");
  await openApps(page);
  await shoot(News, page, "apps");
});

test("Boites, among the apps", async ({ page }) => {
  await page.setViewportSize(Small);
  await page.goto("/guide");
  await openApps(page);
  await page
    .locator("#studio-apps")
    .getByRole("link", { name: "Docs" })
    .scrollIntoViewIfNeeded();
  await shoot(News, page, "boites");
});

test("a page of the guide, between the lists", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/guide/export");
  await expect(
    page.getByRole("navigation", { name: "On this page" }),
  ).toBeVisible();
  await page.waitForLoadState("networkidle");
  await shoot(News, page, "reading");
});

test("the settings", async ({ page }) => {
  await page.setViewportSize(Wide);
  await page.goto("/settings");
  await expect(
    page
      .getByRole("navigation", { name: "Settings" })
      .getByRole("link")
      .first(),
  ).toBeVisible();
  await page.waitForLoadState("networkidle");
  await shoot(News, page, "settings");
});

test("a TIFF with layers in Export", async ({ page }) => {
  await page.setViewportSize(Wide);
  await openFolder(page, [fixture("_DSC0385.JPG")]);
  await enter(page, "Export");
  await choose(page, "Format", "TIFF");
  const layers = page.getByRole("switch", { name: "Layers" });
  await layers.click();
  await expect(layers).toBeChecked();
  await page.mouse.move(0, 0);
  await shoot(FadeNews, page, "layers");
});

test("the guide of a tool", async ({ page }) => {
  await page.setViewportSize(Wide);
  await page.goto("/guide/tools/curve");
  await expect(
    page.getByRole("article").getByRole("heading", { name: "Curve" }),
  ).toBeVisible();
  await page.waitForLoadState("networkidle");
  await shoot(FadeNews, page, "module-guide");
});

test("the hand beside the arrow", async ({ page }) => {
  await page.setViewportSize(Wide);
  await openFolder(page, [fixture("_DSC0385.JPG")]);
  await addStep(page, "Radial gradient");
  const hand = page.getByRole("button", { name: "Move the photo" });
  await page.keyboard.press("h");
  await hand.hover();
  await expect(page.getByRole("tooltip")).toBeVisible();
  // What the new step covers shows for a moment.
  await page.waitForTimeout(2000);
  await shoot(FadeNews, page, "hand");
});

test("a color that is dragged on the photo", async ({ page }) => {
  await page.setViewportSize(Wide);
  await openFolder(page, [fixture("_DSC0385.JPG")]);
  await page.keyboard.press("t");
  await page
    .getByRole("radiogroup", { name: "What a drag changes" })
    .getByRole("radio", { name: "Saturation" })
    .click();
  const box = (await page
    .locator('canvas[aria-label="_DSC0385.JPG"]')
    .boundingBox())!;
  const [x, y] = [box.x + box.width * 0.66, box.y + box.height * 0.74];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y - 150, { steps: 5 });
  // The photo is drawn once more with what it came to.
  await page.waitForTimeout(3000);
  await shoot(FadeNews, page, "grade-on-photo");
  await page.mouse.up();
});

test("what is drawn over the photo, put away", async ({ page }) => {
  await page.setViewportSize(Wide);
  await openFolder(page, [fixture("_DSC0385.JPG")]);
  await addStep(page, "Radial gradient");
  await press(page, "Exposure", "ArrowRight", 10);
  const overlays = page.getByRole("button", { name: "Show overlays" });
  await page.keyboard.press("Shift+o");
  await overlays.hover();
  await expect(page.getByRole("tooltip")).toBeVisible();
  await shoot(FadeNews, page, "overlays");
});

test("the sizes in Export", async ({ page }) => {
  await page.setViewportSize(Wide);
  await openFolder(page, [fixture("_DSC0385.JPG")]);
  await enter(page, "Export");
  await page.getByRole("radio", { name: "2048" }).click();
  await page
    .getByRole("button", { name: "More options" })
    .scrollIntoViewIfNeeded();
  await page.mouse.move(0, 0);
  await shoot(FadeNews, page, "size");
});

test("modules whose pictures are on their way", async ({ page }) => {
  await page.setViewportSize(Wide);
  await page.goto("/modules");
  await page.locator("[data-picture]").first().waitFor();
  await page.evaluate(() => scrollBy(0, 340));
  // They are drawn one after the other.
  await page
    .getByRole("img", { name: /^The photo with/ })
    .first()
    .waitFor();
  await shoot(News, page, "loading");
});

test("the page of Halation", async ({ page }) => {
  await page.setViewportSize(Wide);
  await page.goto("/modules/halation");
  const photos = page.getByRole("article", { name: "Halation" });
  await expect(
    photos.getByRole("img", { name: "The photo with Halation" }),
  ).toBeVisible();
  // A canvas is there a moment before its picture.
  await expect
    .poll(async () => {
      const drawn = photos.locator("canvas");
      const pictures = await drawn.evaluateAll((all) =>
        all.flatMap((canvas) =>
          canvas instanceof HTMLCanvasElement ? [canvas.toDataURL()] : [],
        ),
      );
      return new Set(pictures).size;
    })
    .toBe(2);
  await page.evaluate(() => scrollBy(0, 120));
  await shoot(FadeNews, page, "halation");
});

test("Gradual edits, for the chosen photos", async ({ page }) => {
  const names = ["_DSC0385.JPG", "_DSC0455.JPG", "_DSC0466.JPG"] as const;
  await page.setViewportSize(Wide);
  await openFolder(page, names.map(fixture));
  await select(page, names[2]);
  await slider(page, "Exposure").press("PageUp");
  await slider(page, "Exposure").press("PageUp");
  await openPlugins(page);
  await page.getByRole("switch", { name: "Gradual edits" }).click();
  await page.getByRole("button", { name: "Allow and add" }).click();
  await expect(
    page.getByRole("switch", { name: "Gradual edits", exact: true }),
  ).toBeChecked();
  await leavePlugins(page);
  await enter(page, "Library");
  for (const name of names) await tick(page, name);
  await withChosen(page, "Gradual edits");
  const row = page.getByRole("dialog", { name: "Gradual edits" });
  await expect(row.locator("canvas")).toHaveCount(3, { timeout: 40000 });
  await shoot(FadeNews, page, "gradual-edits");
});

test("one photo opened in place, and the layouts to step through", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1200, height: 750 });
  await openFolder(page, [
    ...["_DSC0385.JPG", "_DSC0455.JPG", "_DSC0466.JPG"].map(fixture),
  ]);
  await settled(page, "_DSC0385.JPG");
  await page.mouse.move(0, 0);
  await page.keyboard.down("Alt");
  await page.keyboard.press("l");
  await expect(page.getByRole("list", { name: "Layouts" })).toBeVisible();
  await shoot(FadeNews, page, "step-layouts");
  await page.keyboard.press("Escape");
  await page.keyboard.up("Alt");
  await openPanel(page, "Export");
  await page.mouse.move(0, 0);
  await shoot(FadeNews, page, "one-page");
});

test("edits on the small pictures", async ({ page }) => {
  const names = ["_DSC0385.JPG", "_DSC0455.JPG", "_DSC0466.JPG"] as const;
  await page.setViewportSize(Wide);
  await openFolder(page, names.map(fixture));
  await enter(page, "Library");
  await tick(page, names[1]);
  await tick(page, names[2]);
  await enter(page, "Color");
  await press(page, "Saturation", "Home");
  await enter(page, "Library");
  for (const name of [names[1], names[2]]) {
    await expect(listedPhoto(page, name).locator("canvas")).toBeVisible();
  }
  await page.mouse.move(0, 0);
  await shoot(FadeNews, page, "small-pictures");
});

test("an effect that looks the same however small", async ({ page }) => {
  const name = "_DSC0385.JPG";
  await page.setViewportSize(Wide);
  await openFolder(page, [fixture(name)]);
  await enter(page, "Effects");
  await press(page, "Length", "ArrowRight", 30);
  await page.mouse.move(0, 0);
  await settled(page, name);
  // The small ones are drawn after it, and the one in the list last.
  const small = listedPhoto(page, name).locator("canvas");
  await expect(small).toBeVisible();
  await shoot(FadeNews, page, "same-everywhere");
});

/** Duotone, as a model could change it when asked to spare the light. */
const shadowInk = readFileSync(
  new URL(
    "../../../../packages/effects/listed/duotone/effect.ts",
    import.meta.url,
  ),
  "utf8",
)
  .replace('label: "Duotone"', 'label: "Shadow ink"')
  .replace(
    "sliders: {",
    `sliders: {
    only: Slider.make({ label: "Only in the shadows", default: 0, min: 0, max: 1, step: 0.01 }),`,
  )
  .replace(
    "return std.mix(color, inks, sliders.strength);",
    `const light = std.smoothstep(0.25, 0.6, brightness(color));
      return std.mix(color, inks, sliders.strength * (1 - light * sliders.only));`,
  )
  .replace("const light = std.mix", "const paper = std.mix")
  .replace("std.mix(dark, light,", "std.mix(dark, paper,");

test("a chat about a photo", async ({ page, context }) => {
  await page.setViewportSize({ width: 1200, height: 750 });
  await takeModel(context);
  const said = "It has the light and the warmth of your image now.";
  await playSignIn(context, "OpenRouter", {
    ...{ key: `sk-or-v1-${"0".repeat(64)}`, code: "a".repeat(32) },
    ...{ models: ["Some model"], takes: ["text", "image"] },
    answers: [
      { calls: [{ tool: "adjust_light", input: { exposure: 0.5 } }], say: "" },
      {
        calls: [{ tool: "adjust_color", input: { temperature: 0.45 } }],
        say: "",
      },
      { calls: [], say: said },
    ],
  });
  await page.goto("/settings?section=ai");
  await signedIn(page, "OpenRouter");
  await choose(page, "Model", "Some model");
  const photo = fixture("_DSC0385.JPG");
  await openFolder(page, [photo]);
  await settled(page, photo.name);
  await openAsk(page);
  await bar(page)
    .locator("input")
    .setInputFiles({
      ...{ name: "other.jpg", mimeType: "image/jpeg" },
      buffer: Buffer.from(fixture("_DSC0455.JPG").bytes),
    });
  await ask(page, "Make it look like this one");
  await expect(answer(page)).toContainText(said);
  await settled(page, photo.name);
  await page.mouse.move(0, 0);
  await shoot(FadeNews, page, "ask-chat");
});

test("a skill that the assistant uses", async ({ page, context }) => {
  await page.setViewportSize({ width: 1200, height: 750 });
  await takeModel(context);
  const said = "It has the faded blacks, soft lights and grain of film now.";
  await playSignIn(context, "OpenRouter", {
    ...{ key: `sk-or-v1-${"0".repeat(64)}`, code: "a".repeat(32) },
    ...{ models: ["Some model"], takes: ["text", "image"] },
    answers: [
      { calls: [{ tool: "use_skill", input: { name: "film-look" } }], say: "" },
      {
        calls: [
          { tool: "adjust_light", input: { blacks: 0.2, highlights: -0.3 } },
          { tool: "adjust_color", input: { saturation: -0.15 } },
          { tool: "adjust_grain", input: { amount: 0.25 } },
        ],
        say: "",
      },
      { calls: [], say: said },
    ],
  });
  await page.goto("/settings?section=ai");
  await signedIn(page, "OpenRouter");
  await choose(page, "Model", "Some model");
  const photo = fixture("_DSC0385.JPG");
  await openFolder(page, [photo]);
  await settled(page, photo.name);
  await openAsk(page);
  await ask(page, "Make it look like film");
  await expect(answer(page)).toContainText(said);
  await settled(page, photo.name);
  await page.mouse.move(0, 0);
  await shoot(FadeNews, page, "ask-skills");
});

test("an effect that the assistant makes", async ({ page, context }) => {
  await page.setViewportSize({ width: 1200, height: 750 });
  await takeModel(context);
  const code = readFileSync(
    new URL(
      "../../../../packages/effects/examples/halftone.ts",
      import.meta.url,
    ),
    "utf8",
  );
  const input = {
    ...{ code, said: "Prints the photo in dots, like a comic." },
    shown: { strength: 1, size: 12 },
  };
  const said = "Fade has no tool for that, so I made one.";
  await playSignIn(context, "OpenRouter", {
    ...{ key: `sk-or-v1-${"0".repeat(64)}`, code: "a".repeat(32) },
    answers: [
      { calls: [{ tool: "make_effect", input }], say: "" },
      { calls: [], say: said },
    ],
  });
  await page.goto("/settings?section=ai");
  await signedIn(page, "OpenRouter");
  const photo = fixture("_DSC0385.JPG");
  await openFolder(page, [photo]);
  await settled(page, photo.name);
  await openAsk(page);
  await ask(page, "Print it like a comic");
  await expect(answer(page)).toContainText(said);
  await expect(answer(page).locator("[aria-busy=false]")).toBeVisible();
  await page.mouse.move(0, 0);
  await shoot(FadeNews, page, "ask-makes");
});

test("a tool that the assistant made", async ({ page, context }) => {
  await page.setViewportSize({ width: 1200, height: 750 });
  await openModule(page, ToolExample);
  await expect(
    page.getByRole("heading", { name: "Even light", exact: true }),
  ).toBeVisible();
  await takeModel(context);
  const input = { brightness: 0.5 };
  await playSignIn(context, "OpenRouter", {
    ...{ key: `sk-or-v1-${"0".repeat(64)}`, code: "a".repeat(32) },
    ...{ models: ["Some model"], takes: ["text", "image"] },
    answers: [
      { calls: [{ tool: "module_evenlight_even_light", input }], say: "" },
    ],
  });
  await page.goto("/settings?section=ai");
  await signedIn(page, "OpenRouter");
  await choose(page, "Model", "Some model");
  const photo = fixture("_DSC0385.JPG");
  await openFolder(page, [photo]);
  await settled(page, photo.name);
  // Room for the chat.
  await page.getByRole("button", { name: "Hide Photos" }).click();
  await openAsk(page);
  await ask(page, "Make it as bright as the others");
  await bar(page).getByRole("button", { name: "Allow" }).click();
  const question = bar(page).getByRole("group", { name: "Let Even light" });
  await expect(question.getByRole("button", { name: "Always" })).toBeEnabled();
  await page.mouse.move(0, 0);
  await shoot(FadeNews, page, "ask-tool");
});

test("modules that someone added, and one of them synced", async ({
  page,
  context,
}) => {
  await page.setViewportSize({ width: 1200, height: 750 });
  const me = { id: "ada", name: "Ada", email: "ada@example.com" };
  await new FakeStudio().signIn(context, me);
  await new FakeDrive().serve(context);
  await openFolder(page, [fixture("_DSC0385.JPG")]);
  await openPlugins(page);
  for (const name of ["Pixelate", "Duotone", "Halation"]) {
    await page.getByRole("switch", { name, exact: true }).click();
  }
  await page.getByRole("button", { name: /^Added by you/ }).click();
  await expect(page.getByRole("switch")).toHaveCount(3, { timeout: 90_000 });
  await page.getByRole("link", { name: "Duotone", exact: true }).click();
  await page.getByRole("switch", { name: "Sync with Boites" }).click();
  await expectSynced(page);
  await page.goBack();
  await expect(page.getByText("Synced", { exact: true })).toBeVisible();
  await page.waitForTimeout(3000);
  await page.mouse.move(0, 0);
  await shoot(FadeNews, page, "kept-modules");
});

test("an effect that is changed by asking", async ({ page }) => {
  await page.setViewportSize({ width: 1200, height: 750 });
  await giveModel(page, {
    state: "available",
    answers: [
      {
        calls: [
          {
            tool: "change_effect",
            input: {
              code: shadowInk,
              said: "A new slider, Only in the shadows, leaves the light parts as they are.",
              shown: { strength: 1, only: 1 },
            },
          },
        ],
        say: "",
      },
    ],
  });
  await openFolder(page, [fixture("_DSC0385.JPG")]);
  await openPlugins(page);
  await page.getByRole("link", { name: "Duotone", exact: true }).click();
  const asking = page.getByRole("region", { name: "Change it by asking" });
  await asking.getByRole("textbox").fill("Keep the colors of the light parts");
  await asking.getByRole("textbox").press("Enter");
  await expect(asking.getByRole("button", { name: "Keep" })).toBeVisible({
    timeout: 40000,
  });
  await expect(page.getByRole("article").locator("canvas")).toHaveCount(2);
  await asking.scrollIntoViewIfNeeded();
  await page.waitForTimeout(1500);
  await page.mouse.move(0, 0);
  await shoot(FadeNews, page, "changed-by-asking");
});

test("an effect behind a link, that nobody reviewed", async ({
  context,
  page,
}) => {
  await page.setViewportSize({ width: 1200, height: 750 });
  const module = randomUUID();
  const studio = new FakeStudio();
  studio.linked.set(module, {
    ...{ module, number: 1, added: 0, state: "linked" },
    words: {
      name: "Soft ink",
      author: "Ada",
      about: "Two inks in the shadows. The light keeps its colors.",
      tags: ["color", "film"],
    },
    content: {
      _tag: "effect",
      source: `// Made from "Duotone" by "Shikanime Studio"\n${shadowInk}`,
      shown: { strength: 1, only: 1 },
    },
  });
  await studio.signIn(context, {
    ...{ id: "ada", name: "Ada", email: "ada@example.com" },
  });
  await openFolder(page, [fixture("_DSC0385.JPG")]);
  // The photo stays open on the way there.
  await openPlugins(page);
  await page.evaluate((path) => {
    history.pushState({}, "", path);
    dispatchEvent(new PopStateEvent("popstate"));
  }, `/modules/${module}`);
  const opened = page.getByRole("article", { name: "Soft ink" });
  await expect(opened.getByRole("slider").nth(1)).toBeVisible();
  await expect(opened.locator("canvas")).toHaveCount(2);
  await page.waitForTimeout(1500);
  await page.mouse.move(0, 0);
  await shoot(FadeNews, page, "shared-by-link");
});

test("Boites as the drive, in the settings", async ({ context, page }) => {
  await new FakeDrive().serve(context);
  await page.setViewportSize(Wide);
  await openFolder(page, [fixture("_DSC0385.JPG")]);
  await openSettings(page, "drive");
  await page
    .getByRole("button", { name: "Connect drive", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Disconnect drive" }),
  ).toBeVisible();
  await page.mouse.move(0, 0);
  await shoot(FadeNews, page, "boites");
});

/** Three sorties, the nearest one first. */
const threeSorties = [
  ["Shooting at the lake", "2027-05-08T14:00", "Annecy"],
  ["Spring convention", "2027-05-22", "Lyon"],
  ["Picnic with everyone", null, null],
] as const;

test("which sortie the photos are for", async ({ page, context }) => {
  await page.setViewportSize(Wide);
  await new FakeSorties(
    threeSorties.map(([title, startsLocal, place]) => ({
      ...{ title, startsLocal, place, token: title },
    })),
  ).serve(context);
  await openFolder(page, ["_DSC0385.JPG", "_DSC0455.JPG"].map(fixture));
  await enter(page, "Library");
  await page.keyboard.press("Control+a");
  await enter(page, "Export");
  await page.getByRole("button", { name: "A sortie", exact: true }).click();
  await expect(
    page.getByRole("dialog", { name: /sortie/ }).getByRole("radio"),
  ).toHaveCount(3);
  await page.mouse.move(0, 0);
  await shoot(FadeNews, page, "sortie");
});

test("a link for the chosen photos", async ({ page, context }) => {
  await page.setViewportSize({ width: 1120, height: 700 });
  await new FakeTransfert().serve(context);
  await openFolder(page, ["_DSC0385.JPG", "_DSC0455.JPG"].map(fixture));
  await enter(page, "Library");
  await page.keyboard.press("Control+a");
  await enter(page, "Export");
  await linkButton(page).click();
  const name = linkWindow(page).getByRole("textbox", { name: "Name" });
  await name.fill("Evening by the sea");
  await page.mouse.move(0, 0);
  await shoot(FadeNews, page, "link");
});

test("how Fade is doing, in graphs", async ({ page }) => {
  await page.setViewportSize({ width: 1120, height: 700 });
  await openFolder(page, ["_DSC0385.JPG", "_DSC0455.JPG"].map(fixture));
  await search(page, "troubleshooting");
  // Any drag is measured, and one over the header draws no photo.
  await page.mouse.move(600, 10);
  await page.mouse.down();
  await page.mouse.move(604, 14, { steps: 40 });
  await page.waitForTimeout(1500);
  await page.mouse.up();
  await expect(
    page.getByRole("img", { name: /frames a second/ }),
  ).toBeVisible();
  await page.mouse.move(0, 0);
  await shoot(FadeNews, page, "graphs");
});

test("a warning sign on the photos that have a problem", async ({ page }) => {
  await page.setViewportSize(Wide);
  const [fine, other] = ["_DSC0385.JPG", "_DSC0455.JPG"].map(fixture);
  const cut = cutRaw(other!.bytes);
  const unread = { name: "_DSC0457.NEF", bytes: new Uint8Array(64) };
  await openFolder(page, [fine!, other!, cut, unread]);
  await enter(page, "Library");
  const marked = page.getByRole("button", { name: `Select ${unread.name}` });
  await expect(marked).toHaveAccessibleDescription(/of this camera yet/);
  await page.mouse.move(0, 0);
  await shoot(FadeNews, page, "file-warnings");
});

test("the module for troubleshooting, with its switch", async ({ page }) => {
  await page.setViewportSize(Small);
  await page.goto("/modules/troubleshooting");
  const turn = page.getByRole("switch", { name: "Troubleshooting" });
  await turn.click();
  await expect(turn).toBeChecked();
  await page.mouse.move(0, 0);
  await shoot(FadeNews, page, "troubleshooting-module");
});

test("a panel that has a problem", async ({ page }) => {
  await page.setViewportSize(Wide);
  await openFolder(page, [cutRaw(fixture("_DSC0455.JPG").bytes)]);
  await expect(anyTrouble(page)).toBeVisible();
  await page.mouse.move(0, 0);
  await shoot(FadeNews, page, "panel-warning");
});

test("the key to search on a small screen", async ({ page }) => {
  await page.setViewportSize(Small);
  await openFolder(page, [fixture("_DSC0385.JPG")]);
  await button(page, "Search").hover();
  await expect(page.getByRole("tooltip")).toBeVisible();
  await shoot(News, page, "search-key");
});

test("what is wrong in Fade, and what helps", async ({ page }) => {
  await page.setViewportSize(Small);
  await troubleshoot(page);
  await expect(
    page.getByRole("region", { name: "Nothing is wrong" }),
  ).toBeVisible();
  await page.evaluate(() => {
    setTimeout(() => {
      throw new Error("Only for the picture");
    });
  });
  const wrong = page.getByRole("region", { name: "1 thing needs attention" });
  await expect(wrong).toBeVisible();
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => scrollBy(0, 48));
  await shoot(FadeNews, page, "troubleshooting");
});

test("a photo that is still being drawn", async ({ page }) => {
  await page.setViewportSize(Wide);
  const drawLate = await slowDown(page);
  await openFolder(page, [fixture("_DSC0385.JPG")]);
  await expect(page.getByRole("img", { name: "_DSC0385.JPG" })).toBeVisible();
  await drawLate(20_000);
  await press(page, "Exposure", "ArrowRight", 4);
  await expect(page.getByLabel("Drawing the photo")).toBeVisible();
  await shoot(FadeNews, page, "drawing");
});

test("a wheel for tones of one's own", async ({ page }) => {
  await page.setViewportSize(Wide);
  await openFolder(page, [fixture("_DSC0385.JPG")]);
  await enter(page, "Color");
  const strip = page.getByRole("group", {
    name: "Points: Tones of the wheels",
  });
  await strip.getByRole("button", { name: "Add a point" }).click();
  await page.getByRole("button", { name: "Change Tone 1" }).dblclick();
  await page.getByRole("textbox", { name: "Name of the point" }).fill("Dusk");
  await page.keyboard.press("Enter");
  await press(page, "Dusk hue", "End", 1);
  await press(page, "Dusk hue", "ArrowLeft", 38);
  await press(page, "Dusk amount", "End", 1);
  await expect(page.getByLabel("Drawing the photo")).toHaveCount(0);
  await strip.evaluate((bar) => bar.scrollIntoView({ block: "end" }));
  await shoot(FadeNews, page, "own-tones");
});

test("a button that says that it worked", async ({ page }) => {
  await page.setViewportSize(Wide);
  await openFolder(page, [
    fixture("_DSC0385.JPG"),
    fixture("_DSC0455.JPG"),
    fixture("_DSC0466.JPG"),
  ]);
  await enter(page, "Crop");
  await button(page, "Level").click();
  await expect(page.getByText("Done", { exact: true })).toBeVisible();
  await shoot(News, page, "pressed");
});

test("what is greyed without a connection", async ({ page, context }) => {
  await page.setViewportSize(Wide);
  await openFolder(page, [fixture("_DSC0385.JPG")]);
  await enter(page, "Export");
  await expect(button(page, "A sortie")).toBeEnabled();
  await context.setOffline(true);
  await expect(button(page, "A sortie")).toBeDisabled();
  await expect(connectionGone(page)).toBeVisible();
  await shoot(News, page, "offline");
});

test("the keys of another app", async ({ page }) => {
  await page.setViewportSize(Wide);
  await openFolder(page, [fixture("_DSC0385.JPG")]);
  await openSettings(page, "shortcuts");
  const choice = page.getByRole("combobox", { name: "Keys like in" });
  await choice.click();
  await page.getByRole("option", { name: "Lightroom", exact: true }).click();
  await expect(choice).toContainText("Lightroom");
  await page.mouse.move(0, 0);
  await page.evaluate(() => scrollTo(0, 180));
  await shoot(FadeNews, page, "keymaps");
});

test("Undo over the photo, and a version for each tool", async ({ page }) => {
  await openFolder(page, [fixture("_DSC0385.JPG")]);
  await press(page, "Exposure", "ArrowRight", 8);
  await expect(versions(page)).toHaveCount(2);
  await press(page, "Saturation", "ArrowRight", 8);
  await expect(versions(page)).toHaveCount(3);
  await settled(page, "_DSC0385.JPG");
  await expect(versions(page).getByRole("progressbar")).toHaveCount(0);
  await expect(versions(page).locator("[aria-busy=true]")).toHaveCount(0);
  await shoot(FadeNews, page, "undo");
});

test("What changed in a version, under its name", async ({ page }) => {
  await openFolder(page, [fixture("_DSC0385.JPG")]);
  await press(page, "Exposure", "ArrowRight", 4);
  await expect(versions(page)).toHaveCount(2);
  for (const name of ["Contrast", "Highlights", "Shadows"])
    await slider(page, name).press("PageUp");
  const newest = versions(page).first();
  await newest.getByText("4 changes").dblclick();
  const field = newest.getByRole("textbox");
  await field.fill("Warm evening");
  await field.press("Enter");
  await settled(page, "_DSC0385.JPG");
  await shoot(FadeNews, page, "version-changes");
});

test("What a photo says, and can be changed", async ({ page }) => {
  await openFolder(page, [fixture("_DSC0385.JPG")]);
  await enterLibrary(page, "Info");
  const details = [
    ["Title", "Evening at the tower"],
    ["Keywords", "night, Paris"],
    ["Location", "48.8584, 2.2945"],
    ["Author", "Ana Lee"],
  ] as const;
  for (const [label, text] of details) {
    await button(page, new RegExp(`^${label}: `)).click();
    await page.getByLabel(label, { exact: true }).fill(text);
    await page.keyboard.press("Enter");
    await expect(page.getByLabel("Writing into the file")).toHaveCount(0);
    await expect(button(page, `${label}: ${text}`)).toBeVisible();
  }
  await button(page, "Title: Evening at the tower").scrollIntoViewIfNeeded();
  await page.mouse.move(0, 0);
  await shoot(FadeNews, page, "photo-details");
});
