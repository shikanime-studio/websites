import type { DocsPage } from "../pages";
import { readingOrder } from "@shikanime-studio/guide/order";
import { sections } from "../../data/sections";
import { addressOf } from "../addresses";
import { docsPages } from "../pages";
import { namedTrailOf } from "../trail";
import { headings } from "./headings";

export interface Place {
  readonly kind: "section" | "page" | "part";
  readonly label: string;
  /** The pages that lead to it, which tells it from others of its name. */
  readonly detail: string;
  /** The file of its page in the repository. */
  readonly file: string;
  /** The address of its page. */
  readonly address: string;
  /** The address of the first page of its section. */
  readonly section: string;
  /** The id of its heading on the page. */
  readonly heading: string | undefined;
}

/** A page by its title, and by its name in the list if that is another. */
function placesOn(page: DocsPage, section: string): readonly Place[] {
  const steps = namedTrailOf(docsPages, page.path).map(({ label }) => label);
  const name = steps.at(-1) ?? page.label;
  const isSection = page.path === section;
  const label = isSection ? name : page.title;
  const at = {
    ...{ file: page.file, address: addressOf(page.path) },
    section: addressOf(section),
  };
  const [title, ...parts] = headings.get(page.file) ?? [];
  return [
    {
      ...{ ...at, label, kind: isSection ? "section" : "page" },
      detail: (label.includes(name) ? steps.slice(0, -1) : steps).join(" / "),
      heading: title?.id,
    },
    ...parts.map(({ id, text }) => ({
      ...{ ...at, label: text, kind: "part" as const, heading: id },
      detail: steps.join(" / "),
    })),
  ];
}

/** Every page in the order they are read, and then all parts of them. */
export const placesToFind = (): readonly Place[] => {
  const all = sections.flatMap(({ path }) =>
    readingOrder(docsPages, path).flatMap((page) => placesOn(page, path)),
  );
  return [
    ...all.filter(({ kind }) => kind !== "part"),
    ...all.filter(({ kind }) => kind === "part"),
  ];
};
