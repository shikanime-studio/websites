import type { Page } from "@playwright/test";

/** The chat with the assistant, beside the photo or under it. */

const Ask = /^Ask/;
const Assistant = /assistant/;

export const bar = (page: Page) => page.getByRole("region", { name: Ask });

export const field = (page: Page) =>
  bar(page).getByRole("textbox", { name: "Ask for an edit" });

export async function ask(page: Page, text: string) {
  await field(page).fill(text);
  await field(page).press("Enter");
}

/** The last one. */
export const answer = (page: Page) =>
  bar(page).getByRole("article", { name: Assistant }).last();
