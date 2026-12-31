import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import { tiffWith } from "@shikanime-studio/images/testings/tiff-with-notes";
import * as fc from "fast-check";
import {
  enter,
  fixture,
  openDetails,
  openFolder,
  openPanel,
  pageTab,
  photo,
  press,
  tick,
  withChosen,
} from "./folder";
import { lensRaf } from "./raf";

/** Rating photos, and showing and choosing them by that. */

const names = ["_DSC0385.JPG", "_DSC0455.JPG", "_DSC0466.JPG"] as const;

const button = (page: Page, name: string | RegExp) =>
  page.getByRole("button", { name, exact: true });
const thumbnail = (page: Page, name: string) => button(page, `Select ${name}`);
const listed = (page: Page) =>
  page.getByRole("group", { name: "All photos" }).getByRole("button");
const bar = (page: Page) => page.getByRole("group", { name: "Filter and add" });
/** All photos, or only some of them, with how many there are. */
const view = (page: Page, name: string) =>
  bar(page).getByRole("button", { name: new RegExp(`^${name}\\s*\\d+$`) });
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

/** Rate one photo with keys, and leave none chosen. */
async function rate(page: Page, name: string, ...keys: string[]) {
  await tick(page, name);
  for (const key of keys) await page.keyboard.press(key);
  await tick(page, name);
}

const order = async (page: Page, name: string) => {
  await bar(page).getByRole("button", { name: "Order" }).click();
  await page.getByRole("menuitemradio", { name }).click();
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
      if (index > 0) await page.keyboard.press("ArrowRight");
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

    await view(page, "Picked").click();
    await expect(listed(page)).toHaveCount(2);
    await tick(page, names[0]);
    await withChosen(page, "Choose all photos");
    await expect(chosen(page)).toContainText("2 photos chosen");
    await view(page, "All").click();
    await withChosen(page, "Choose the others instead");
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
  await expect(view(page, "Edited")).toContainText("1");
  await view(page, "Edited").click();
  await expect(listed(page)).toHaveCount(1);
  await expect(thumbnail(page, names[0])).toBeVisible();
  await view(page, "All").click();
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

/** Where the photos are, which nothing that opens may change. */
const places = (page: Page) =>
  listed(page).evaluateAll((all) =>
    all.map((one) => {
      const { x, y, width, height } = one.getBoundingClientRect();
      return [x, y, width, height];
    }),
  );

for (const viewport of [
  { width: 1280, height: 800 },
  { width: 390, height: 844 },
  { width: 360, height: 640 },
]) {
  test.describe(`at ${viewport.width} pixels`, () => {
    test.use({ viewport, hasTouch: viewport.width < 768 });

    test("no photo moves, whatever opens over them", async ({ page }) => {
      await openFolder(page, names.map(fixture));
      await page.getByRole("link", { name: "Library", exact: true }).click();
      await expect(listed(page)).toHaveCount(3);
      const before = await places(page);
      const stay = async () => {
        expect(await places(page)).toEqual(before);
        const { scrollWidth, clientWidth } = await page.evaluate(
          () => document.documentElement,
        );
        expect(scrollWidth).toBe(clientWidth);
      };
      const more = button(page, "More for the chosen photos");
      const Opens: Record<string, () => Promise<unknown>> = {
        tick: async () => {
          await tick(page, names[2]);
          await expect(more).toBeInViewport({ ratio: 1 });
        },
        filter: () => filter(page, stay),
        // A computer has panels for it, which take their room from the photos.
        ...(viewport.width < 768 && {
          details: async () => {
            await openDetails(page);
            await stay();
            await button(page, "Close the details").click();
          },
        }),
        add: async () => {
          await button(page, "Add photos").click();
          const dialog = page.getByRole("dialog", { name: "Add photos" });
          await expect(dialog).toBeVisible();
          await stay();
          await page.keyboard.press("Escape");
          await expect(dialog).toBeHidden();
        },
      };
      const order = await generated(
        "what is opened, in turn",
        fc.shuffledSubarray(Object.keys(Opens), {
          minLength: Object.keys(Opens).length,
        }),
      );
      for (const name of order) {
        await Opens[name]!();
        await stay();
      }
      await more.click();
      await expect(page.getByRole("menu")).toBeVisible();
      await stay();
    });
  });
}

test("the Library starts as photos only, and gets them back", async ({
  page,
}) => {
  const { bytes } = fixture(names[0]);
  await openFolder(
    page,
    Array.from({ length: 60 }, (_, at) => ({ name: `${at}.JPG`, bytes })),
  );
  await enter(page, "Library");
  const shown = page.locator("[data-panel]");
  await expect(shown).toHaveCount(1);

  const photos = page.getByRole("group", { name: "All photos" });
  await photos.hover();
  await page.mouse.wheel(0, 900);
  /** The photos whose middle is in sight. */
  const inSight = async () => {
    const box = (await photos.boundingBox())!;
    return listed(page).evaluateAll(
      (all, { y, height }) =>
        all.flatMap((one) => {
          const at = one.getBoundingClientRect();
          const middle = at.y + at.height / 2;
          const isIn = middle > y && middle < y + height;
          return isIn ? [one.getAttribute("aria-label")!] : [];
        }),
      box,
    );
  };
  const first = "Select 0.JPG";
  await expect.poll(inSight).not.toContain(first);
  const order = await generated(
    "the panels, in turn",
    fc.shuffledSubarray(["Info", "Camera", "Project", "Copy edits", "Sort"], {
      minLength: 2,
    }),
  );
  for (const name of order) {
    const before = new Set(await inSight());
    await openPanel(page, name);
    // It takes some of the room, and the photos that were looked at stay.
    await expect
      .poll(async () => {
        const now = await inSight();
        return now.some((one) => before.has(one)) && !now.includes(first);
      })
      .toBe(true);
  }
  // They are there on the next visit too.
  const count = await shown.count();
  await page.reload();
  await expect(shown).toHaveCount(count);
  const hide = page.getByRole("button", { name: /^Hide / });
  while ((await hide.count()) > 0) await hide.first().click();
  await expect(shown).toHaveCount(1);
});

test("the filter is a menu, or a panel once it is made one", async ({
  page,
}) => {
  await openFolder(page, names.map(fixture));
  await enter(page, "Library");
  await button(page, "Filter").click();
  await button(page, "Open Filter as a panel").click();
  const panel = page.getByRole("region", { name: "Filter", exact: true });
  await panel.getByRole("textbox", { name: "Name contains" }).fill("466");
  await expect(listed(page)).toHaveCount(1);
  // Its key comes back with what the filter asks for, once it is folded.
  await expect(button(page, "Filter (1)")).toHaveCount(0);
  await button(page, "Hide Filter").click();
  await button(page, "Filter (1)").click();
  await button(page, "Put back in Photos").click();
  await expect(panel).toHaveCount(0);
  await filter(page, (dialog) =>
    expect(dialog.getByRole("textbox", { name: "Name contains" })).toHaveValue(
      "466",
    ),
  );
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test("details open when asked, and back closes them", async ({ page }) => {
    await openFolder(page, names.map(fixture));
    await page.getByRole("link", { name: "Library", exact: true }).tap();
    const tools = page.getByRole("group", { name: "Library tools" });
    await expect(listed(page)).toHaveCount(3);
    await expect(tools).toHaveCount(0);
    await openDetails(page);
    await expect(tools).toBeVisible();
    // They are in the address, as all that opens.
    await page.reload();
    await expect(tools).toBeVisible();
    await page.goBack();
    await expect(tools).toHaveCount(0);
    await expect(listed(page)).toHaveCount(3);
  });

  test("a tap gives stars and marks, and chooses by them", async ({ page }) => {
    await openFolder(page, names.map(fixture));
    await pageTab(page, "Library").tap();
    await tick(page, names[0]);
    await button(page, "4 stars").tap();
    await expect(thumbnail(page, names[0])).toHaveAccessibleDescription(
      "4 stars",
    );
    await tick(page, names[0]);
    await tick(page, names[1]);
    await button(page, "Reject").tap();
    await expect(thumbnail(page, names[1])).toHaveAccessibleDescription(
      "Rejected",
    );
    await button(page, "Unselect all").tap();
    await expect(chosen(page)).toHaveCount(0);
    await filter(page, (dialog) =>
      dialog.getByRole("button", { name: "Not marked" }).tap(),
    );
    await expect(listed(page)).toHaveCount(2);
    await tick(page, names[0]);
    await withChosen(page, "Choose all photos");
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

test.describe("rated in the files", () => {
  const encode = (text: string) => new TextEncoder().encode(text);

  const packet = (
    stars: number,
    isGood: boolean,
  ) => `<x:xmpmeta xmlns:x="adobe:ns:meta/">
 <rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
  <rdf:Description rdf:about=""
    xmlns:xmp="http://ns.adobe.com/xap/1.0/"
    xmlns:xmpDM="http://ns.adobe.com/xmp/1.0/DynamicMedia/"
   xmp:Rating="${stars}"
   xmpDM:good="${isGood ? "True" : "False"}"/>
 </rdf:RDF>
</x:xmpmeta>`;

  const tiff = (packet: string) => tiffWith(encode(packet));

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
      { name: "_DSC0455.fade.tif", bytes: tiff(packet(beside, false)) },
      fixture(names[2]),
      { name: "_DSC0466.fade.tif", bytes: tiff(packet(5, true).slice(0, -3)) },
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

    await rate(page, names[1], "p");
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
    // With what the camera shows of it, as every RAF has.
    const raw = lensRaf(new Uint8Array(fixture(names[2]).bytes));
    await openFolder(page, [fixture(names[0]), fixture(names[1]), raw]);
    await enter(page, "Library");
    const said = new RegExp(`Picked.*${stars} star`);
    for (const name of [names[0], raw.name]) {
      await rate(page, name, `${stars}`, "p");
      await expect(thumbnail(page, name)).toHaveAccessibleDescription(said);
    }
    await expect
      .poll(() => textOnDisk(page, names[0]))
      .toContain(`<xmp:Rating>${stars}</xmp:Rating>`);
    await expect
      .poll(() => textOnDisk(page, raw.name.replace(/[^.]*$/, "fade.tif")))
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
    await thumbnail(page, names[0]).click();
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
    await rate(page, names[0], "4");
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
