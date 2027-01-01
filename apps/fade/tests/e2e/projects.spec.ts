import type { Page } from "@playwright/test";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";
import { expectSameNavbar } from "@shikanime-studio/config/phone-page";
import {
  expectPointed,
  lookFor,
  results,
} from "@shikanime-studio/config/studio-search";
import { listedPhotos } from "../testings/controls";
import {
  addFolder,
  allPhotos,
  answerFolder,
  backToPhotos,
  createProject,
  enter,
  enterLibrary,
  expectPlace,
  fixture,
  openFolder,
  openPlugins,
  openSettings,
  photo,
  press,
  select,
  slider,
  startProject,
  tick,
  toProjects,
  unopened,
  versions,
  withChosen,
} from "../testings/folder";

/** Photos and their edits, kept together under a name. */

const [first, second, third] = [
  "_DSC0385.JPG",
  "_DSC0455.JPG",
  "_DSC0466.JPG",
].map(fixture) as [
  ReturnType<typeof fixture>,
  ReturnType<typeof fixture>,
  ReturnType<typeof fixture>,
];

const card = (page: Page, name: string) =>
  page.getByRole("article", { name, exact: true });
const sources = (page: Page) =>
  page.getByRole("list", { name: "Photos from" }).getByRole("listitem");
const exposure = (page: Page) =>
  slider(page, "Exposure").getAttribute("aria-valuenow");

/** Opens a project in the Library, where the photo it was left on is marked. */
async function openInLibrary(page: Page, name: string, on = first.name) {
  await page.getByRole("button", { name: `Open ${name}`, exact: true }).click();
  return expectInLibrary(page, on);
}

async function expectInLibrary(page: Page, on: string) {
  await expectPlace(page, "all");
  const marked = allPhotos(page).getByRole("button", { name: `Select ${on}` });
  await expect(marked).toHaveAttribute("aria-current", "true");
  return marked;
}

/** And goes on to that photo, in Edit. */
async function openCard(page: Page, name: string, on = first.name) {
  await (await openInLibrary(page, name, on)).click();
  await expectPlace(page);
  await expect(photo(page, on)).toBeVisible();
}

/** One more project of a folder, from the page of projects. */
async function make(page: Page, name: string) {
  await page.getByRole("button", { name: "New project" }).click();
  await page.getByRole("button", { name: "Choose a folder" }).click();
  await startProject(page, name);
  await expect(photo(page, first.name)).toBeVisible();
}

/** Saved once it has come to rest. */
async function brighten(page: Page, steps: number) {
  const before = await versions(page).count();
  await press(page, "Exposure", "ArrowRight", steps);
  await expect(versions(page)).toHaveCount(before + 1);
  return exposure(page);
}

test("a new project waits on the page of projects, one press away", async ({
  page,
}) => {
  await openFolder(page, [first]);
  await toProjects(page);
  await answerFolder(page, "second shoot", [second, third]);
  await page.getByRole("button", { name: "New project" }).click();
  await page.getByRole("button", { name: "Choose a folder" }).click();
  await createProject(page, "Portfolio");

  await expect(page).toHaveURL("/");
  const made = page.getByRole("article").first();
  await expect(made).toHaveAccessibleName("Portfolio");
  await expect(made.locator("img")).toHaveCount(2);
  await expect(unopened(page)).toHaveCount(1);
  await expect(unopened(page)).toBeFocused();
  await page.keyboard.press("Enter");
  await expectPlace(page, "all");
  await expect(listedPhotos(page)).toHaveCount(2);

  await toProjects(page);
  await expect(unopened(page)).toHaveCount(0);
  await openInLibrary(page, "Portfolio", second.name);
  await expect(listedPhotos(page)).toHaveCount(2);
});

test("a project leads from the projects to its photos, one of them and the export", async ({
  page,
}) => {
  await openFolder(page, [first, second]);
  await toProjects(page);
  await openInLibrary(page, "shoot");
  await page.getByRole("button", { name: `Select ${second.name}` }).click();
  await expectPlace(page);
  await expect(photo(page, second.name)).toBeVisible();

  // The way back is the same.
  await page.goBack();
  await expectPlace(page, "all");
  await page.goBack();
  await expect(page).toHaveURL("/");
  await page.goForward();
  await page.goForward();
  await expect(photo(page, second.name)).toBeVisible();

  await enter(page, "Export");
  await expect(page.getByRole("region", { name: "Export" })).toBeVisible();
});

test("one photo looks another way in each project", async ({ page }) => {
  await openFolder(page, [first]);
  const bright = await brighten(page, 6);
  await toProjects(page);
  await make(page, "Portfolio");
  expect(await exposure(page)).toBe("0");
  const dim = await brighten(page, 2);
  expect(dim).not.toBe(bright);

  await toProjects(page);
  await expect(page.getByRole("article")).toHaveCount(2);
  await openCard(page, "shoot");
  await expect(slider(page, "Exposure")).toHaveAttribute(
    "aria-valuenow",
    bright!,
  );
  await toProjects(page);
  await openCard(page, "Portfolio");
  await expect(slider(page, "Exposure")).toHaveAttribute("aria-valuenow", dim!);
});

test("a project gathers folders, and tells photos of one name apart", async ({
  page,
}) => {
  await openFolder(page, [first, second]);
  await enter(page, "Library");
  // Another camera, which had the same name for another photo.
  await answerFolder(page, "second camera", [
    { name: first.name, bytes: third.bytes },
  ]);
  await addFolder(page);
  await expect(listedPhotos(page)).toHaveCount(3);
  await enter(page, "Color");
  await expect(photo(page, "_DSC0385 (2).JPG")).toBeVisible();
  await enterLibrary(page, "Project");
  await expect(sources(page)).toHaveText([
    /^shoot\s*2$/,
    /^second camera\s*1$/,
  ]);

  // Again, which adds nothing.
  await addFolder(page);
  await expect(sources(page)).toHaveCount(2);
  await expect(listedPhotos(page)).toHaveCount(3);
});

test("a project opens where it was left, also after a new visit", async ({
  context,
  page,
}) => {
  await openFolder(page, [first, second]);
  await select(page, second.name);
  await expect(photo(page, second.name)).toBeVisible();
  await toProjects(page);
  await expect(card(page, "shoot").locator("img")).toHaveCount(2);
  await expect(card(page, "shoot")).toContainText("2 photos");
  await page.close();

  const later = await context.newPage();
  await later.goto("/");
  await expect(card(later, "shoot").locator("img")).toHaveCount(2);
  await openCard(later, "shoot", second.name);
  await later.reload();
  await expect(photo(later, second.name)).toBeVisible();
});

test("a project that is left at once still knows its photo", async ({
  page,
}) => {
  await openFolder(page, [first, second, third]);
  await toProjects(page);
  await make(page, "Portfolio");
  // The photos of the last project stay on screen until these are there.
  await select(page, second.name);
  await expect(photo(page, second.name)).toBeVisible();

  // In the page, to be sooner than the second after which changes are saved on
  // their own. On a computer that takes longer, this tries nothing special.
  await page.evaluate(async (name) => {
    const find = async (selector: string) => {
      while (true) {
        const found = document.querySelector<HTMLElement>(selector);
        if (found) return found;
        await new Promise((resolve) => setTimeout(resolve, 5));
      }
    };
    const projects = await find(".studio-brand__home");
    (await find(`[aria-label='Select ${name}']`)).click();
    projects.click();
    (await find("[aria-label='Open shoot']")).click();
  }, third.name);
  await expectInLibrary(page, first.name);
  await toProjects(page);
  await openCard(page, "Portfolio", third.name);
});

test("photos leave a project with their edits, and stay in the folder", async ({
  page,
}) => {
  await openFolder(page, [first, second]);
  await enter(page, "Library");
  await tick(page, first.name);
  await withChosen(page, /^Remove/);
  const question = page.getByRole("alertdialog");
  await question.getByRole("button", { name: "Cancel" }).click();
  await expect(listedPhotos(page)).toHaveCount(2);
  await withChosen(page, /^Remove/);
  await question.getByRole("button", { name: "Remove" }).click();
  await expect(listedPhotos(page)).toHaveCount(1);
  await enter(page, "Color");
  await expect(photo(page, second.name)).toBeVisible();

  // It is still where it was.
  await enter(page, "Library");
  await addFolder(page);
  await expect(listedPhotos(page)).toHaveCount(2);
});

test("some photos become a project of their own, with their edits", async ({
  page,
}) => {
  await openFolder(page, [first, second, third]);
  const value = await brighten(page, 5);
  await page
    .getByRole("button", { name: `Select ${second.name}` })
    .click({ modifiers: ["ControlOrMeta"] });
  await enter(page, "Library");
  await withChosen(page, "New project of 2 photos");
  await createProject(page, "Best");
  // The question is gone, and all photos are still there, with a way over.
  await expect(listedPhotos(page)).toHaveCount(3);
  // It is there a second time for screen readers.
  await expect(
    page.getByText("“Best” is with your projects.").first(),
  ).toBeVisible();
  await page
    .getByRole("region", { name: "Notifications" })
    .getByRole("button", { name: "Open", exact: true })
    .click();
  await expect(listedPhotos(page)).toHaveCount(2);
  await enter(page, "Color");
  await expect(slider(page, "Exposure")).toHaveAttribute(
    "aria-valuenow",
    value!,
  );
});

test("a project is renamed, and deleted only after a question", async ({
  page,
}) => {
  await openFolder(page, [first]);
  await toProjects(page);
  await page.getByRole("button", { name: "More for shoot" }).click();
  await page.getByRole("menuitem", { name: "Rename" }).click();
  await page.getByRole("textbox", { name: "Name" }).fill("Autumn");
  await page.keyboard.press("Enter");
  await expect(card(page, "Autumn")).toBeVisible();

  await backToPhotos(page).click();
  await expect(photo(page, first.name)).toBeVisible();
  await toProjects(page);
  await page.getByRole("button", { name: "More for Autumn" }).click();
  await page.getByRole("menuitem", { name: "Delete" }).click();
  const question = page.getByRole("alertdialog");
  await question.getByRole("button", { name: "Delete" }).click();
  await expect(page.getByText("No projects yet")).toBeVisible();
  // What was open is gone as well.
  await page.goto("/");
  await expect(page.getByText("No projects yet")).toBeVisible();
});

test("a folder that moved is found again, and the edits with it", async ({
  page,
}) => {
  await openFolder(page, [first, second]);
  const value = await brighten(page, 4);
  await page.evaluate(async () => {
    const root = await navigator.storage.getDirectory();
    await root.removeEntry("shoot", { recursive: true });
  });
  await page.reload();
  await expect(page.getByText("can't be read now")).toBeVisible();
  await expect(page.getByText("Not connected")).toBeVisible();

  const find = page.getByRole("button", { name: "Find the folder of shoot" });
  await answerFolder(page, "wrong", [third]);
  await find.click();
  // Said a second time for screen readers.
  await expect(page.getByText("are not in that folder").first()).toBeVisible();
  await answerFolder(page, "moved", [first, second]);
  await find.click();
  await expect(photo(page, first.name)).toBeVisible();
  await expect(slider(page, "Exposure")).toHaveAttribute(
    "aria-valuenow",
    value!,
  );
});

/** As a Fade without projects left it: a folder that is open, and its edits. */
test("a folder from before projects opens, and becomes one with its edits", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByText("No projects yet")).toBeVisible({
    timeout: 45_000,
  });
  await answerFolder(page, "old", [first]);
  await page.evaluate(async () => {
    const folder = await (window as any).showDirectoryPicker();
    const request = indexedDB.open("fade-folder", 1);
    await new Promise<void>((resolve, reject) => {
      request.onupgradeneeded = () =>
        request.result.createObjectStore("handles");
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const transaction = request.result.transaction("handles", "readwrite");
        transaction.objectStore("handles").put(folder, "last");
        transaction.oncomplete = () => resolve();
      };
    });
    request.result.close();
  });
  await page.goto("/");
  await enter(page, "Color");
  await expect(photo(page, first.name)).toBeVisible();
  const value = await brighten(page, 7);

  await enterLibrary(page, "Project");
  await page.getByRole("button", { name: "Make a project" }).click();
  await createProject(page);
  // It took the place of the same photos, and is open.
  await expect(sources(page)).toHaveText([/^old\s*1$/]);
  await toProjects(page);
  await expect(unopened(page)).toHaveCount(0);
  await openCard(page, "old");
  await enter(page, "Color");
  await expect(slider(page, "Exposure")).toHaveAttribute(
    "aria-valuenow",
    value!,
  );
  await expect(versions(page)).toHaveCount(2);
});

test("Projects comes first in the header, and the places back to the photos", async ({
  page,
}) => {
  await openFolder(page, [first]);
  const header = page.getByRole("banner");
  const home = header.getByRole("link", { name: "Projects", exact: true });
  await home.click();
  await expect(page).toHaveURL("/");
  await expect(home).toHaveAttribute("aria-current", "page");
  // It leads back to what was open there.
  await backToPhotos(page).click();
  await expect(photo(page, first.name)).toBeVisible();
});

test("the navbar is the same on every page, with the places greyed until photos are open", async ({
  page,
}) => {
  const header = page.getByRole("banner");
  const photos = header.getByRole("link", { name: "Photos", exact: true });
  await openFolder(page, [first]);
  await expect(photos).not.toHaveAttribute("aria-disabled");
  await expect(
    header.getByRole("navigation", { name: "Fade" }).getByRole("link"),
  ).toHaveText(["Projects", "Photos", "Modules", "Guide", "News"]);
  const places = ["Guide", "Projects", "Photos"];
  const others = ["/", "/settings", "/modules", "/whats-new"];
  await expectSameNavbar(page, [
    async () => undefined,
    ...places.map((name) => async () => {
      const link = header.getByRole("link", { name, exact: true });
      await link.click();
      await expect(link).toHaveAttribute("aria-current", "page");
    }),
    ...others.map((path) => () => page.goto(path)),
  ]);

  const visit = await page.context().browser()!.newPage();
  await visit.goto(new URL("/", page.url()).href);
  const place = visit
    .getByRole("banner")
    .getByRole("link", { name: "Photos", exact: true });
  await expect(place).toHaveAttribute("aria-disabled", "true");
  await expect(place).toHaveAccessibleDescription(
    "Photos: Open a project first",
  );
  await expect(place).not.toHaveAttribute("href");
  await visit.context().close();
});

test("every page of a small phone leads back to the photos", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await openFolder(page, [first]);
  const header = page.getByRole("banner");
  for (const open of [openSettings, openPlugins, toProjects]) {
    await open(page);
    // None is below another one, and all of the header still fits.
    await expect(
      page.getByRole("navigation", { name: "Where this page is" }),
    ).toHaveCount(0);
    await expect(
      header.getByRole("button", { name: "Sign in" }),
    ).toBeInViewport({
      ratio: 1,
    });
    await backToPhotos(page).click();
    await expect(photo(page, first.name)).toBeVisible();
  }
});

test("a project that can't be kept says why, and what helps", async ({
  page,
}) => {
  await page.goto("/");
  await answerFolder(page, "shoot", [first]);
  await page.evaluate(() => {
    IDBObjectStore.prototype.put = () => {
      throw new DOMException("No room", "QuotaExceededError");
    };
  });
  await page.getByRole("button", { name: "New project" }).first().click();
  const form = page.getByRole("dialog");
  await form.getByRole("button", { name: "Choose a folder" }).click();
  await form.getByRole("button", { name: "Create" }).click();
  await expect(form.getByText("The project could not be made.")).toContainText(
    "This browser could not read or save it. It may be full",
  );
});

const refuseFolder = (name: string) => {
  StorageManager.prototype.getDirectory = () =>
    Promise.reject(new DOMException("No", name));
};
/** A browser whose own storage for the site fails in this way. */
const failStorage = (page: Page, name: string) =>
  page.addInitScript(refuseFolder, name);

const choosePhotos = async (page: Page) => {
  await page.goto("/?new=true");
  const [chooser] = await Promise.all([
    page.waitForEvent("filechooser"),
    page.getByRole("button", { name: "Choose photos" }).click(),
  ]);
  await chooser.setFiles(
    [first, second].map(({ name }) =>
      fileURLToPath(new URL(`./fixtures/${name}`, import.meta.url)),
    ),
  );
};

// As Firefox does: it keeps a database there, and refuses the file system.
test("a private window keeps a project, also after a refresh", async ({
  page,
}) => {
  await failStorage(page, "SecurityError");
  await choosePhotos(page);
  await startProject(page);
  await expect(photo(page, first.name)).toBeVisible();
  await page.reload();
  await expect(photo(page, first.name)).toBeVisible();
});

test("a browser that can't keep photos is not given any, and says why", async ({
  page,
}) => {
  await failStorage(page, "InvalidStateError");
  await page.goto("/?new=true");
  const choose = page.getByRole("button", { name: "Choose photos" });
  await expect(choose).toBeDisabled();
  await expect(choose).toHaveAccessibleDescription(
    /Single photos can't be added\..*The browser lets Fade keep no files\./,
  );
});

test("a browser that fails to keep photos does not blame the connection", async ({
  page,
}) => {
  await choosePhotos(page);
  // It worked until then, or none could be chosen.
  await page.evaluate(refuseFolder, "InvalidStateError");
  const form = page.getByRole("dialog");
  await form.getByRole("button", { name: "Create" }).click();
  const said = form.getByText("The project could not be made.");
  await expect(said).toContainText("This browser could not read or save it.");
  await expect(said).not.toContainText("connection");
});

for (const width of [390, 1280]) {
  test(`before a project is open, the search shows the greyed page itself: ${String(width)}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/");
    await lookFor(page, "photos");
    const greyed = page
      .getByRole("link", { name: "Photos", includeHidden: true })
      .and(page.locator("[aria-disabled=true]"))
      .filter({ visible: true });
    await expectPointed(page, greyed, "marked");
    const found = results(page).first();
    await expect(found).toContainText("Open a project first");
    await found.click();
    await expectPointed(page, greyed, "chosen");
    await expect(page).toHaveURL("/");
  });
}
