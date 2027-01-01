import type { FullText } from "@shikanime-studio/std";
import * as Pages from "@shikanime-studio/guide/pages";
import { Effect } from "effect";
import { family, make } from "effect/reactivity/Atom";
import { readTexts } from "./read-texts";

/** A part of a page of the guide, with what it says. */
export interface GuidePart {
  readonly path: string;
  /** The id of its title. None for the beginning of a page. */
  readonly id: string | undefined;
  readonly title: string;
  readonly text: FullText.Text;
}

/** The first title of a page is its own. */
const partsOf = ({ path, passages }: Pages.Said) =>
  passages.map(({ id, title, text }, index) => ({
    ...{ path, title, text, id: index === 0 ? undefined : id },
  }));

/** Every part of the guide in a language, in the order that it is read in. */
export const guidePartsAtom = family((language: string) =>
  make(
    Effect.gen(function* () {
      const said = yield* Pages.allSaid(language);
      const parts = yield* readTexts(said.flatMap(partsOf), ({ text }) => text);
      return parts.map(([part, text]): GuidePart => ({ ...part, text }));
    }),
  ),
);
