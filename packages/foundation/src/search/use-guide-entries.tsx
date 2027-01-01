import type { GuidePart } from "./guide-atoms";
import type { SearchEntry } from "./search";
import { useAtomValue } from "@effect/atom-react";
import { GuideIcon, ListIcon } from "@shikanime-studio/design";
import { useLanguage, useStudioWords } from "@shikanime-studio/design/i18n";
import { Spot } from "@shikanime-studio/guide";
import * as Pages from "@shikanime-studio/guide/pages";
import { useNavigate } from "@tanstack/react-router";
import { getOrElse, isFailure } from "effect/reactivity/AsyncResult";
import { GuideAddress } from "../guide/address";
import { AppsKey, page } from "../pointing/whereabouts";
import { guidePartsAtom } from "./guide-atoms";

const nothing = (): readonly GuidePart[] => [];

/** Whether the texts of the guide didn't come, so that only titles are found. */
export const useIsGuideMissing = (): boolean =>
  isFailure(useAtomValue(guidePartsAtom(useLanguage())));

/** The guide: its pages, and each part of one, by its title and its text. */
export function useGuideEntries(): readonly SearchEntry[] {
  const words = useStudioWords();
  const navigate = useNavigate();
  const language = useLanguage();
  const parts = getOrElse(useAtomValue(guidePartsAtom(language)), nothing);
  const pages = Pages.allIn(language);
  const titles = new Map(pages.map(({ path, title }) => [path, title]));
  const beginnings = new Map(
    parts
      .filter(({ id }) => id === undefined)
      .map(({ path, text }) => [path, text]),
  );
  const shared = { group: words.guide, isSearchedOnly: true };
  return [
    ...pages.map(({ path, title }) => ({
      ...{ ...shared, id: `guide:${path}`, label: title },
      ...{ icon: <GuideIcon />, text: beginnings.get(path) },
      where: [page(GuideAddress), AppsKey],
      run: () =>
        void navigate({ href: Spot.toAddress(GuideAddress, { path }) }),
    })),
    ...parts.flatMap(({ id, path, text, title }) => {
      if (id === undefined) return [];
      const address = Spot.toAddress(GuideAddress, { path });
      return {
        ...{ ...shared, id: `guide:${path}#${id}`, label: title, text },
        ...{ detail: titles.get(path), icon: <ListIcon /> },
        where: [{ by: "id", id, on: address }, page(GuideAddress), AppsKey],
        run: () =>
          void navigate({
            href: Spot.toAddress(GuideAddress, { path, part: id }),
          }),
      };
    }),
  ];
}
