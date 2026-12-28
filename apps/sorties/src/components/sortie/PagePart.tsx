import type { ReactNode } from "react";
import type { Spot } from "../../lib/sortie/page-parts";

/** A part of a sortie, that stands on its page or with the rest below it. */
export interface SortiePart {
  readonly spot: Spot;
  readonly label: string;
  readonly content: ReactNode;
}

/** The part, if the page is its place. `MoreParts` has the others. */
export const PagePart = ({ part }: { part: SortiePart }) =>
  part.spot === "page" ? part.content : null;
