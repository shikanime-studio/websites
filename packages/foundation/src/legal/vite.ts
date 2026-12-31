import type { Plugin } from "vite";
import type { WayTo } from "#legal/legal-markdown";
import { markdown } from "@shikanime-studio/markdown/vite";
import { besideIt } from "#legal/legal-markdown";
import { readLegalText } from "#legal/read-legal-text";

/** Where an app shows the legal pages. */
export interface LegalOptions {
  /** How one leads to another, where that is not `/legal/privacy`. */
  readonly wayTo?: WayTo;
}

/** Brings the legal pages of the studio into an app, in every language. */
export const legalTexts = ({ wayTo = besideIt }: LegalOptions = {}): Plugin =>
  markdown({ read: readLegalText(wayTo) });
