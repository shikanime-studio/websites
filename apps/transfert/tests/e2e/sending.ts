import type { Page } from "@playwright/test";
import { Buffer } from "node:buffer";
import { expect } from "@playwright/test";
import * as fc from "fast-check";
import { signIn } from "./people";

/** The page that files are sent from, as someone uses it. */

/** What the file input of Playwright takes. */
export interface Chosen {
  readonly name: string;
  readonly mimeType: string;
  readonly buffer: Buffer;
}

const aWord = /^[a-zéàü]{2,9}$/;
const aFile = /^[a-z]{3,12}\.txt$/;
const aLink = /\/t\/[a-z0-9]+$/;

/** Some words, as someone writes them. */
export const words = fc
  .array(fc.stringMatching(aWord), { minLength: 1, maxLength: 5 })
  .map((parts) => parts.join(" "));

/** Small files, each with a name of its own. */
export const smallFiles = (minLength: number, maxLength: number) =>
  fc
    .uniqueArray(fc.stringMatching(aFile), {
      minLength,
      maxLength,
    })
    .map((names) =>
      names.map((name): Chosen => ({
        name,
        mimeType: "text/plain",
        buffer: Buffer.from(name),
      })),
    );

export const ready = (page: Page) => page.getByText("Link ready");
export const getLink = (page: Page) =>
  page.getByRole("button", { name: "Get a link" });

/** The page for sending, once it answers. A new dev server may reload it. */
export async function openSending(page: Page) {
  await expect(async () => {
    await page.goto("/", { waitUntil: "networkidle" });
    await expect(
      page.getByRole("button", { name: "Choose files" }),
    ).toBeVisible({ timeout: 10_000 });
  }).toPass({ timeout: 60_000 });
}

export const choose = (page: Page, files: readonly Chosen[]) =>
  page.locator('input[type="file"]').setInputFiles([...files]);

/** What can be said of a link before it is made. */
export interface Said {
  readonly title?: string;
  readonly message?: string;
  readonly password?: string;
  /** How long it lasts, as the page writes it. */
  readonly lasts?: string;
}

export const field = (page: Page, name: string) =>
  page.getByRole("textbox", { name, exact: true });

export async function chooseEnd(page: Page, label: string, end: string) {
  await page.getByRole("combobox", { name: label }).click();
  await page.getByRole("option", { name: end, exact: true }).click();
}

export async function say(
  page: Page,
  { title, message, password, lasts }: Said,
) {
  if (title !== undefined) await field(page, "Name").fill(title);
  if (message !== undefined) await field(page, "Message").fill(message);
  if (password !== undefined) {
    await page.getByLabel("Password", { exact: true }).fill(password);
  }
  if (lasts !== undefined) await chooseEnd(page, "The link ends after", lasts);
}

/** Sends files as someone new, and gives the path of the link to them. */
export async function sendAsSomeoneNew(
  page: Page,
  files: readonly Chosen[],
  said: Said = {},
): Promise<string> {
  await signIn(page);
  await openSending(page);
  await choose(page, files);
  await say(page, said);
  await getLink(page).click();
  await expect(ready(page)).toBeVisible();
  const link = await page.getByText(aLink).textContent();
  return new URL(link ?? "").pathname;
}
