import { existsSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { addressOf, libraryId, pathOf } from "./addresses";
import { lostPage, sitemapPage } from "./site";

const folder = (path: string) =>
  fileURLToPath(new URL(`../../${path}`, import.meta.url));

const ending = /\.(?:md|tsx)$/;

const filesIn = (path: string, recursive = false): string[] =>
  readdirSync(folder(path), { encoding: "utf8", recursive })
    .filter((file) => ending.test(file))
    .map((file) => file.replaceAll("\\", "/").replace(ending, ""));

/** Everything that is written when the site is built, by its address. */
export const writtenAddresses = (): string[] => [
  ...filesIn("docs", true).map((id) => addressOf(pathOf(id))),
  ...readdirSync(folder("../../packages"))
    .filter((name) => existsSync(folder(`../../packages/${name}/README.md`)))
    .map((name) => addressOf(libraryId(name))),
  ...filesIn("src/components/examples").map((name) => `/examples/${name}/`),
  lostPage,
  sitemapPage,
];
