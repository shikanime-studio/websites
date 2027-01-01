import type { Page } from "@playwright/test";
import { expect } from "@playwright/test";
import { developmentSite } from "@shikanime-studio/design/ports";
import { allowFrom } from "./allowing";
import { pressUntil } from "./people";

const ofSortie = /\/s\/[0-9a-f]{24}$/;
const ofAgenda = /Agenda/;
const atTwo = /, 14:00$/;
const setAtTwo = /at 14:00/;

/** What someone does on their page of Links, and in the apps around it. */

export async function chooseHandle(page: Page, handle: string) {
  await page.goto(`${developmentSite("accounts")}/settings/profile`);
  const save = page.getByRole("button", { name: "Save handle" });
  await page.getByRole("textbox", { name: "Handle" }).fill(handle);
  await save.click();
  await expect(save).toBeDisabled({ timeout: 30_000 });
}

export async function addLink(page: Page, url: string, name: string) {
  await page.getByRole("button", { name: "Add a link" }).click();
  const form = page.getByRole("dialog", { name: "Add a link" });
  await form.getByRole("textbox", { name: "Address" }).fill(url);
  await form.getByRole("textbox", { name: "Name" }).fill(name);
  await form.getByRole("button", { name: "Add", exact: true }).click();
  await expect(form).toHaveCount(0);
}

/** Plans a sortie in Sorties, whose first page is open, and sets its date. */
export async function planSortie(page: Page, title: string) {
  await page.getByLabel("Title").fill(title);
  await pressUntil(page.getByRole("button", { name: "Get the link" }), () =>
    page.waitForURL(ofSortie, { timeout: 15_000 }),
  );
  await page
    .getByRole("grid", { name: ofAgenda })
    .getByRole("button", { name: atTwo })
    .nth(2)
    .click();
  await expect(page.getByText(setAtTwo).first()).toBeVisible();
}

/**
 * Puts the sortie that is open on the page of links of who runs it, which they
 * let Sorties do for the first time. The sortie stays open.
 */
export async function showOnLinks(page: Page) {
  const link = page.url();
  await allowFrom(page.getByRole("button", { name: "Show on my Links page" }));
  await expect(page.getByText("On your Links page")).toBeVisible();
  expect(page.url()).toBe(link);
}

/** Chooses a handle on the page of links that needs one. */
export async function chooseHandleInLinks(page: Page, handle: string) {
  await page.getByRole("button", { name: "Choose your handle" }).click();
  const window = page.getByRole("dialog", { name: "Choose your handle" });
  await window.getByRole("textbox", { name: "Handle" }).fill(handle);
  await window.getByRole("button", { name: "Use this handle" }).click();
  await expect(window).toHaveCount(0);
}
