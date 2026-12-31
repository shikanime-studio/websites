import { expect, it } from "vitest";
import { addressOf } from "../addresses";
import { docsPages } from "../pages";
import { headings } from "./headings";
import { placesToFind } from "./places";

const places = placesToFind();

it("has every page once, and every heading of each", () => {
  const pages = places.filter(({ kind }) => kind !== "part");
  expect(pages.map(({ address }) => address).toSorted()).toEqual(
    docsPages.map(({ path }) => addressOf(path)).toSorted(),
  );
  for (const { file, path } of docsPages) {
    const here = places.filter(({ address }) => address === addressOf(path));
    expect(here.map(({ heading }) => heading)).toEqual(
      headings.get(file)?.map(({ id }) => id),
    );
  }
});

it("has each page under its title and its name in the list", () => {
  for (const { label, path, title } of docsPages) {
    const page = places.find(
      ({ address, kind }) => kind === "page" && address === addressOf(path),
    );
    if (!page) continue;
    expect(page.label).toBe(title);
    expect(`${page.detail} ${page.label}`).toContain(label);
  }
});
