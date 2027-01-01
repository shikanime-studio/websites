import type { Page } from "@playwright/test";
import { setTimeout } from "node:timers/promises";
import { expect, test } from "@playwright/test";
import { FakeDrive } from "../testings/drive";
import { fixture, openFolder, toProjects } from "../testings/folder";
import { FakeStudio } from "../testings/studio";

/** What people see of the projects, from one frame to the next. */

const names = ["_DSC0385.JPG", "_DSC0455.JPG", "_DSC0466.JPG"];
const person = { id: "aiko", name: "Aiko", email: "aiko@example.com" };

declare global {
  interface Window {
    seen: string[];
  }
}

/** Writes down each state in which cards are seen, once. */
function watchCards() {
  window.seen = [];
  const isSeen = (element: Element) =>
    element.checkVisibility({ visibilityProperty: true });
  const look = () => {
    const cards = [...document.querySelectorAll("article")].filter(isSeen);
    const pictures = cards.flatMap((card) => [
      ...card.querySelectorAll("[data-picture]"),
    ]);
    const states = pictures.map((each) => each.getAttribute("data-picture"));
    const state = `${cards.length} cards: ${states.join(", ")}`;
    if (cards.length > 0 && window.seen.at(-1) !== state)
      window.seen.push(state);
    requestAnimationFrame(look);
  };
  look();
}

const covers = (page: Page) => page.getByRole("article").locator("img");

test("projects show at once, with their photos, on a phone too", async ({
  browser,
}) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
  });
  await new FakeDrive().serve(context);
  await new FakeStudio().signIn(context, person);
  const page = await context.newPage();
  await openFolder(page, names.map(fixture));
  await toProjects(page);
  await expect(covers(page)).toHaveCount(names.length);

  // The server answers after the device does.
  await context.route("**/rpc", async (route) => {
    await setTimeout(400);
    await route.fallback();
  });
  await page.addInitScript(watchCards);
  await page.reload();
  await expect(covers(page)).toHaveCount(names.length);
  await expect
    .poll(() => page.evaluate(() => window.seen))
    .toEqual(["1 cards: shown, shown, shown"]);
});
