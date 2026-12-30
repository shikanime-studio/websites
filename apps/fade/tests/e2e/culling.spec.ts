import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import * as fc from "fast-check";
import { enter, fixture, openFolder, pageTab, photo, press } from "./folder";

/** Rating photos, and showing and choosing them by that. */

const names = ["_DSC0385.JPG", "_DSC0455.JPG", "_DSC0466.JPG"] as const;

const button = (page: Page, name: string | RegExp) =>
  page.getByRole("button", { name, exact: true });
const thumbnail = (page: Page, name: string) => button(page, `Select ${name}`);
const listed = (page: Page) =>
  page.getByRole("group", { name: "All photos" }).getByRole("button");
const bar = (page: Page) =>
  page.getByRole("group", { name: "Filter and choose" });
const chosen = (page: Page) =>
  page.getByRole("group", { name: "Chosen photos" });

/** The filter, which stays open for as long as `ask` needs it. */
async function filter(
  page: Page,
  ask: (dialog: ReturnType<Page["getByRole"]>) => Promise<void>,
) {
  await bar(page)
    .getByRole("button", { name: /^Filter/ })
    .click();
  const dialog = page.getByRole("dialog", { name: "Filter" });
  await ask(dialog);
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
}

const order = async (page: Page, name: string) => {
  await bar(page).getByRole("button", { name: "Order" }).click();
  await page.getByRole("menuitemradio", { name }).click();
};

const choose = async (page: Page, name: string | RegExp) => {
  await bar(page).getByRole("button", { name: "Choose" }).click();
  await page.getByRole("menuitem", { name }).click();
};

test.describe("with keys", () => {
  test("a shoot is rated with one key for each photo, and kept", async ({
    page,
  }) => {
    const stars = await generated(
      "stars",
      fc.shuffledSubarray([1, 2, 3, 4, 5], { minLength: 3, maxLength: 3 }),
    );
    await openFolder(page, names.map(fixture));
    await enter(page, "Library");
    for (const [index, name] of names.entries()) {
      await thumbnail(page, name).click();
      await page.keyboard.press(`${stars[index]}`);
      await expect(thumbnail(page, name)).toHaveAccessibleDescription(
        stars[index] === 1 ? "1 star" : `${stars[index]} stars`,
      );
    }
    const byStars = [...names].sort(
      (a, b) => stars[names.indexOf(b)]! - stars[names.indexOf(a)]!,
    );
    const inOrder = byStars.map((name) => `Select ${name}`);
    await order(page, "Most stars");
    const labels = () =>
      listed(page).evaluateAll((all) => all.map((one) => one.ariaLabel));
    await expect.poll(labels).toEqual(inOrder);

    // Both are there on the next visit.
    await page.reload();
    await expect.poll(labels).toEqual(inOrder);

    const least = [...stars].sort((a, b) => a - b)[1]!;
    await filter(page, (dialog) =>
      dialog.getByRole("button", { name: `At least ${least} stars` }).click(),
    );
    await expect.poll(labels).toEqual(inOrder.slice(0, 2));
    await expect(bar(page)).toContainText("2 of 3");
    await expect(button(page, "Filter (1)")).toBeVisible();
  });

  test("photos leave the filter as they are marked, until none is left", async ({
    page,
  }) => {
    await openFolder(page, names.map(fixture));
    await enter(page, "Library");
    await filter(page, (dialog) =>
      dialog.getByRole("button", { name: "Not marked" }).click(),
    );
    for (const [index, key] of ["p", "x", "p"].entries()) {
      await expect(thumbnail(page, names[index]!)).toHaveAttribute(
        "aria-current",
        "true",
      );
      await page.keyboard.press(key);
      await expect(thumbnail(page, names[index]!)).toHaveCount(0);
    }
    await expect(page.getByText("No photo fits the filter")).toBeVisible();
    await button(page, "Show all photos").click();
    await expect(listed(page)).toHaveCount(3);

    await choose(page, /^Picked/);
    await expect(chosen(page)).toContainText("2 photos chosen");
    await choose(page, "Choose the others instead");
    await expect(thumbnail(page, names[1])).toHaveAttribute(
      "aria-current",
      "true",
    );
    await expect(thumbnail(page, names[1])).toHaveAccessibleDescription(
      "Rejected",
    );
  });
});

test("photos are found by their name and by what was done to them", async ({
  page,
}) => {
  await openFolder(page, names.map(fixture));
  await press(page, "Exposure", "ArrowRight", 4);
  await enter(page, "Library");
  await choose(page, /^Edited/);
  await expect(thumbnail(page, names[0])).toHaveAttribute(
    "aria-current",
    "true",
  );
  await filter(page, async (dialog) => {
    await dialog.getByRole("button", { name: "Not edited" }).click();
    await expect(listed(page)).toHaveCount(2);
    // What nobody looked for is offered, but greyed out.
    await expect(dialog.getByRole("button", { name: "Blurry" })).toBeDisabled();
    await dialog.getByRole("textbox", { name: "Name contains" }).fill("466");
    await expect(listed(page)).toHaveCount(1);
  });

  // The filter goes along to Edit, which says so.
  await enter(page, "Color");
  await expect(photo(page, names[2])).toBeVisible();
  await expect(thumbnail(page, names[0])).toHaveCount(0);
  // An edit does not take the photo away from who is editing it.
  await press(page, "Exposure", "ArrowRight", 4);
  await expect(photo(page, names[2])).toBeVisible();
  await button(page, "Show 2 photos that the filter hides").click();
  await expect(thumbnail(page, names[0])).toBeVisible();
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test("a tap gives stars and marks, and chooses by them", async ({ page }) => {
    await openFolder(page, names.map(fixture));
    await pageTab(page, "Library").tap();
    await button(page, "4 stars").tap();
    await expect(thumbnail(page, names[0])).toHaveAccessibleDescription(
      "4 stars",
    );
    await thumbnail(page, names[1]).tap();
    await button(page, "Reject").tap();
    await expect(thumbnail(page, names[1])).toHaveAccessibleDescription(
      "Rejected",
    );
    await filter(page, (dialog) =>
      dialog.getByRole("button", { name: "Not marked" }).tap(),
    );
    await expect(listed(page)).toHaveCount(2);
    await choose(page, "Choose all photos");
    await expect(chosen(page)).toContainText("2 photos chosen");
    // It goes to all of them, and so does the second press, which ends it.
    await button(page, "3 stars").tap();
    for (const name of [names[0], names[2]]) {
      await expect(thumbnail(page, name)).toHaveAccessibleDescription(
        "3 stars",
      );
    }
    await button(page, "3 stars").tap();
    await expect(thumbnail(page, names[0])).toHaveAccessibleDescription("");
    const { scrollWidth, clientWidth } = await page.evaluate(
      () => document.documentElement,
    );
    expect(scrollWidth).toBe(clientWidth);
  });
});

test.describe("rated in another app", () => {
  const encode = (text: string) => new TextEncoder().encode(text);

  /** As Lightroom Classic writes it. */
  const packet = (
    stars: number,
    pick: number,
  ) => `<x:xmpmeta xmlns:x="adobe:ns:meta/">
 <rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
  <rdf:Description rdf:about=""
    xmlns:xmp="http://ns.adobe.com/xap/1.0/"
    xmlns:xmpDM="http://ns.adobe.com/xmp/1.0/DynamicMedia/"
   xmp:Rating="${stars}"
   xmpDM:pick="${pick}"/>
 </rdf:RDF>
</x:xmpmeta>`;

  /** The camera wrote zero stars, in as many bytes as any other number. */
  const withStars = (name: string, stars: number) => {
    const { bytes } = fixture(name);
    const text = new TextDecoder("latin1").decode(bytes);
    const at = text.indexOf("<xmp:Rating>0<") + "<xmp:Rating>".length;
    const changed = new Uint8Array(bytes);
    changed.set(encode(`${stars}`), at);
    return { name, bytes: changed };
  };

  test("photos show the stars and flags of their files, until Fade rates them", async ({
    page,
  }) => {
    const stars = await generated("stars", fc.integer({ min: 2, max: 5 }));
    const beside = await generated("beside", fc.integer({ min: 2, max: 5 }));
    await openFolder(page, [
      withStars(names[0], stars),
      fixture(names[1]),
      { name: "_DSC0455.xmp", bytes: encode(packet(beside, -1)) },
      fixture(names[2]),
      { name: "_DSC0466.xmp", bytes: encode(packet(5, 1).slice(0, -3)) },
    ]);
    await enter(page, "Library");
    await expect(thumbnail(page, names[0])).toHaveAccessibleDescription(
      `${stars} stars`,
    );
    await expect(thumbnail(page, names[1])).toHaveAccessibleDescription(
      new RegExp(`Rejected.*${beside} stars`),
    );
    // A damaged file is not believed.
    await expect(thumbnail(page, names[2])).toHaveAccessibleDescription("");

    await thumbnail(page, names[1]).click();
    await page.keyboard.press("p");
    // What Fade did not change stays as the file has it.
    const picked = new RegExp(`Picked.*${beside} stars`);
    await expect(thumbnail(page, names[1])).toHaveAccessibleDescription(picked);
    await page.reload();
    await expect(thumbnail(page, names[1])).toHaveAccessibleDescription(picked);
    await expect(thumbnail(page, names[0])).toHaveAccessibleDescription(
      `${stars} stars`,
    );
  });

  /** The bytes of a file of the folder, as another app would read them. */
  const onDisk = async (page: Page, name: string) => {
    const bytes = await page.evaluate(async (name) => {
      const root = await navigator.storage.getDirectory();
      const folder = await root.getDirectoryHandle("shoot");
      const handle = await folder.getFileHandle(name).catch(() => null);
      return handle && [...(await (await handle.getFile()).bytes())];
    }, name);
    return new Uint8Array(bytes ?? []);
  };
  const textOnDisk = async (page: Page, name: string) =>
    new TextDecoder("latin1").decode(await onDisk(page, name));

  test("what is rated in Fade is in the files, for every other app", async ({
    page,
  }) => {
    const stars = await generated("stars", fc.integer({ min: 1, max: 5 }));
    const raw = { name: "RAW1.arw", bytes: encode("a RAW that nobody reads") };
    await openFolder(page, [fixture(names[0]), fixture(names[1]), raw]);
    await enter(page, "Library");
    const said = new RegExp(`Picked.*${stars} star`);
    for (const name of [names[0], raw.name]) {
      await thumbnail(page, name).click();
      await page.keyboard.press(`${stars}`);
      await page.keyboard.press("p");
      await expect(thumbnail(page, name)).toHaveAccessibleDescription(said);
    }
    await expect
      .poll(() => textOnDisk(page, names[0]))
      .toContain(`<xmp:Rating>${stars}</xmp:Rating>`);
    await expect
      .poll(() => textOnDisk(page, "RAW1.xmp"))
      .toContain(`xmp:Rating="${stars}"`);
    // Not a byte of the picture moved, and the others were left alone.
    const before = fixture(names[0]).bytes;
    const after = await onDisk(page, names[0]);
    expect(after).toHaveLength(before.length);
    const half = Math.floor(before.length / 2);
    expect(after.slice(half)).toEqual(new Uint8Array(before.slice(half)));
    expect(await onDisk(page, names[1])).toEqual(
      new Uint8Array(fixture(names[1]).bytes),
    );
    expect(await onDisk(page, raw.name)).toEqual(new Uint8Array(raw.bytes));

    // The file is what tells it from now on, also without what Fade kept.
    await page.evaluate(
      () =>
        new Promise((resolve) => {
          const request = indexedDB.deleteDatabase("fade-ratings");
          request.onsuccess = resolve;
          request.onblocked = resolve;
        }),
    );
    await page.reload();
    for (const name of [names[0], raw.name]) {
      await expect(thumbnail(page, name)).toHaveAccessibleDescription(said);
    }
    // And the photo can still be opened.
    await thumbnail(page, names[0]).dblclick();
    await expect(photo(page, names[0])).toBeVisible();
  });

  test("a folder that may not be changed keeps its photos, and Fade the ratings", async ({
    page,
  }) => {
    await openFolder(page, [fixture(names[0])]);
    await enter(page, "Library");
    await page.evaluate(() => {
      let isAllowed = false;
      const state = async () => (isAllowed ? "granted" : "prompt");
      Object.assign(FileSystemHandle.prototype, {
        queryPermission: state,
        requestPermission: state,
      });
      Object.assign(window, { allow: () => (isAllowed = true) });
    });
    await thumbnail(page, names[0]).click();
    await page.keyboard.press("4");
    await page
      .getByRole("banner")
      .getByRole("button", { name: /attention|wrong/i })
      .click();
    const trouble = page.getByRole("dialog", { name: "Needs attention" });
    await expect(trouble).toContainText("is only in Fade");
    expect(await onDisk(page, names[0])).toEqual(
      new Uint8Array(fixture(names[0]).bytes),
    );
    await page.evaluate("window.allow()");
    await trouble.getByRole("button", { name: "Allow changes" }).click();
    await expect
      .poll(() => textOnDisk(page, names[0]))
      .toContain("<xmp:Rating>4</xmp:Rating>");
    await expect(trouble).toBeHidden();
  });
});
