import type { Page } from "@playwright/test";

const Selects = /^Select /;

/** What the tests press, by the name that people read. */

export const button = (page: Page, name: string | RegExp) =>
  page.getByRole("button", { name, exact: true });

/** The photos to choose from, wherever they are listed. */
export const listedPhotos = (page: Page) =>
  page.getByRole("button", { name: Selects });

/** A photo among those, by the name of its file. */
export const listedPhoto = (page: Page, name: string) =>
  button(page, `Select ${name}`);

export const graph = (page: Page) => page.getByRole("list", { name: "Graph" });
