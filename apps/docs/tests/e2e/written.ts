import type { Page as DocsPage } from "../../src/lib/navigation";
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { constantFrom } from "fast-check";
import { libraryId, pathOf } from "../../src/lib/addresses";
import { readingOrder } from "../../src/lib/navigation";

/** A page as its file in `docs/` has it, to compare the site with. */
export interface WrittenPage extends DocsPage {
  file: string;
  title: string;
  text: string;
}

const extension = /\.md$/;
const heading = /^# (.+)$/m;
const sidebarLabel = /^sidebar_label: (.+)$/m;
const sidebarPosition = /^sidebar_position: (.+)$/m;
const anything = /^/;

const docs = fileURLToPath(new URL("../../docs/", import.meta.url));
const packages = fileURLToPath(
  new URL("../../../../packages/", import.meta.url),
);

function valueOf(pattern: RegExp, text: string, file: string): string {
  const value = pattern.exec(text)?.[1];
  if (!value) throw new Error(`${file} has no ${pattern.source}`);
  return value;
}

const inDocs: readonly WrittenPage[] = readdirSync(docs, {
  recursive: true,
  encoding: "utf8",
})
  .filter((file) => file.endsWith(".md"))
  .map((file) => {
    const text = readFileSync(`${docs}${file}`, "utf8");
    const title = valueOf(heading, text, file);
    return {
      file: `apps/docs/docs/${file}`,
      title,
      text,
      path: pathOf(file.replace(extension, "")),
      label: sidebarLabel.exec(text)?.[1] ?? title,
      position: Number(valueOf(sidebarPosition, text, file)),
    };
  });

/** A package has its README as its page. */
const inPackages: readonly WrittenPage[] = readdirSync(packages).map(
  (library) => {
    const file = `${library}/README.md`;
    const text = readFileSync(`${packages}${file}`, "utf8");
    return {
      file: `packages/${file}`,
      title: valueOf(heading, text, file),
      text,
      path: libraryId(library),
      label: library,
      position: 2,
    };
  },
);

export const written: readonly WrittenPage[] = [...inDocs, ...inPackages];

/** Any page of the site, or any that has something in its text. */
export const anyPage = (having = anything) =>
  constantFrom(
    ...written
      .filter(({ text }) => having.test(text))
      .map(({ file, path, title }) => ({ file, path, title })),
  );

/** The pages of a section, from its first to its last. */
export const pagesIn = (section: string): WrittenPage[] =>
  readingOrder(written, section).flatMap(({ path }) =>
    written.filter((page) => page.path === path),
  );
