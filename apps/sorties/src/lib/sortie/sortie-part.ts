import type { ReactNode } from "react";
import type { Spot } from "./page-parts";

/** A part of a sortie, that stands on its page or with the rest below it. */
export interface SortiePart {
  readonly spot: Spot;
  /** What the rest is called while it is closed. */
  readonly label: string;
  readonly content: ReactNode;
}

/** A part whose place is always the page. */
export const onPage = (content: ReactNode): SortiePart => ({
  spot: "page",
  label: "",
  content,
});
