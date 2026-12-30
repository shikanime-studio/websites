import type { Page } from "@playwright/test";
import type { Person } from "./people";
import { expect } from "@playwright/test";
import { developmentSite } from "@shikanime-studio/design/ports";
import { answer, enterApp, pressUntil } from "./people";

/** Projects belong to Fade, and their folders to Transfert. */

const transfert = developmentSite("transfert");
const fade = developmentSite("fade");

/** Accounts asks whether an app may do something. */
const asked = /\/consent\?/;

export const files = (page: Page) =>
  page.getByRole("list", { name: "Files" }).getByRole("listitem");

/** The projects that someone is in, in Fade. */
export const openProjects = ({ page }: Person) =>
  page.goto(`${fade}/shared`, { waitUntil: "networkidle" });

export async function invite({ page }: Person, email: string) {
  await page.getByLabel("Email address").fill(email);
  await page.getByRole("button", { name: "Invite", exact: true }).click();
}

/** Makes a project in Fade, by someone who was never there. */
export async function makeProject(owner: Person, title: string) {
  const { page } = owner;
  await enterApp(owner, "fade");
  await openProjects(owner);
  await page.getByLabel("Name of the project").fill(title);
  await page.getByRole("button", { name: "Make a project" }).click();
  await expect(page.getByRole("heading", { name: title })).toBeVisible();
}

/** Accepts an invitation in Fade, by someone who was never there. */
export async function joinProject(guest: Person, title: string) {
  const { page } = guest;
  await enterApp(guest, "fade");
  await openProjects(guest);
  await expect(page.getByText(`invites you to ${title}`)).toBeVisible();
  await page.getByRole("button", { name: "Join" }).click();
  await page.getByRole("link", { name: title }).click();
  await expect(page.getByRole("heading", { name: title })).toBeVisible();
}

/** Lets Transfert see the projects, by someone who was never there. */
export async function showProjects(who: Person) {
  const { page } = who;
  await enterApp(who, "transfert");
  await page.goto(`${transfert}/projects`);
  await pressUntil(page.getByRole("button", { name: "Show my projects" }), () =>
    page.waitForURL(asked, { timeout: 15_000 }),
  );
  await expect(
    page.getByText("See the projects you share in Fade"),
  ).toBeVisible();
  await answer(page, "Allow");
  await page.waitForURL(`${transfert}/**`);
}

/** Opens the folder of a project from the list in Transfert. */
export async function openFolder({ page }: Person, title: string) {
  await page.goto(`${transfert}/projects`);
  await page
    .getByRole("list", { name: "Projects" })
    .getByRole("link", { name: title })
    .click();
  await expect(page.getByRole("heading", { name: title })).toBeVisible();
}
