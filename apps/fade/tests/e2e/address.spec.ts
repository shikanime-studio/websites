import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { listedPhotos } from "../testings/controls";
import {
  answerFolder,
  createProject,
  enter,
  expectPlace,
  fixture,
  goToPlace,
  openFolder,
  openMade,
  photo,
  select,
  toProjects,
} from "../testings/folder";

/** What is open is in the address, so a refresh or another tab finds it. */

const [first, second, third] = [
  "_DSC0385.JPG",
  "_DSC0455.JPG",
  "_DSC0466.JPG",
].map(fixture) as [
  ReturnType<typeof fixture>,
  ReturnType<typeof fixture>,
  ReturnType<typeof fixture>,
];

const partOf = (page: Page, name: string) =>
  new URL(page.url()).searchParams.get(name);
const projectOf = (page: Page) => new URL(page.url()).pathname;

/** Chooses it, and waits until the address says so. */
async function goTo(page: Page, name: string) {
  const before = partOf(page, "photo");
  await select(page, name);
  await expect(photo(page, name)).toBeVisible();
  await expect.poll(() => partOf(page, "photo")).not.toBe(before);
  await expect.poll(() => partOf(page, "photo")).toBeTruthy();
}

test("Fade starts with the projects, also while one is open", async ({
  page,
}) => {
  await openFolder(page, [first]);
  for (const address of ["/", "/projects"]) {
    await page.goto(address);
    await expect(
      page.getByRole("heading", { name: "Projects", exact: true }),
    ).toBeVisible();
    await expect(page).toHaveURL("/");
    await expect(page.getByRole("article", { name: "shoot" })).toBeVisible();
  }
});

test("a refresh stays with the project, the page and the photo", async ({
  page,
}) => {
  await openFolder(page, [first, second]);
  await goTo(page, second.name);
  const address = page.url();
  // No name of a file is sent to the server.
  expect(address).not.toContain("DSC");
  await page.reload();
  await expect(photo(page, second.name)).toBeVisible();
  await expect(page).toHaveURL(address);

  await enter(page, "Library");
  await expect.poll(() => partOf(page, "photo")).toBeTruthy();
  await page.reload();
  await expect(listedPhotos(page)).toHaveCount(2);
  await expectPlace(page, "library");
  await expect(
    page.getByRole("button", { name: `Select ${second.name}` }).first(),
  ).toHaveAttribute("aria-current", "true");
});

test("two tabs each keep their own photo", async ({ context, page }) => {
  await openFolder(page, [first, second]);
  await goTo(page, second.name);
  const other = await context.newPage();
  await other.goto(page.url());
  await expect(photo(other, second.name)).toBeVisible();
  await goTo(other, first.name);
  await page.reload();
  await expect(photo(page, second.name)).toBeVisible();
  await other.reload();
  await expect(photo(other, first.name)).toBeVisible();
});

test("going back leads through the projects that were open", async ({
  page,
}) => {
  await openFolder(page, [first, second]);
  const before = projectOf(page);
  await toProjects(page);
  await answerFolder(page, "other shoot", [third]);
  await page.getByRole("button", { name: "New project" }).click();
  await page.getByRole("button", { name: "Choose a folder" }).click();
  await createProject(page, "Portfolio");
  await openMade(page);
  await expect(listedPhotos(page)).toHaveCount(1);
  const after = projectOf(page);
  expect(after).not.toBe(before);

  await page.goBack();
  await expect(page).toHaveURL("/");
  await page.goBack();
  await expect(photo(page, first.name)).toBeVisible();
  expect(projectOf(page)).toBe(before);
  await page.goForward();
  await page.goForward();
  await expect(listedPhotos(page)).toHaveCount(1);
  expect(projectOf(page)).toBe(after);
});

test("a filter of the Library is there after a refresh", async ({ page }) => {
  await openFolder(page, [first, second]);
  await goToPlace(page, "library&only=picked");
  await expect(listedPhotos(page)).toHaveCount(0);
  await page.reload();
  await expect.poll(() => partOf(page, "only")).toBe("picked");
  await expect(listedPhotos(page)).toHaveCount(0);

  await page.getByRole("button", { name: "Show all photos" }).first().click();
  await expect(listedPhotos(page)).toHaveCount(2);
  await expect.poll(() => partOf(page, "only")).toBeNull();
  await page.reload();
  await expect(listedPhotos(page)).toHaveCount(2);
});

test("a project that is not here says so, and leads to the projects", async ({
  page,
}) => {
  await openFolder(page, [first]);
  await page.goto(`/project/${crypto.randomUUID()}`);
  await expect(
    page.getByText("This project is not here any more").first(),
  ).toBeVisible();
  await expect(page).toHaveURL("/");
  await expect(page.getByRole("article", { name: "shoot" })).toBeVisible();
});
