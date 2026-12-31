import type { ReactNode } from "react";
import type { SearchEntry } from "./search";
import { useStudioWords } from "@shikanime-studio/design/i18n";
import { sectionAddress } from "@shikanime-studio/design/settings";
import { useNavigate } from "@tanstack/react-router";
import { page, SettingsKey } from "../pointing/whereabouts";

interface Section {
  /** Its name in the address. */
  readonly id: string;
  readonly title: string;
  readonly icon: ReactNode;
}

/** Sections of the settings page, which the search opens. */
export function useSectionEntries(
  sections: readonly Section[],
  /** The settings page, with its search. */
  settings = "/settings",
): readonly SearchEntry[] {
  const words = useStudioWords();
  const navigate = useNavigate();
  const [pathname = "", search = ""] = settings.split("?");
  return sections.map(({ id, title, icon }) => {
    const href = sectionAddress(pathname, search, id);
    return {
      ...{ id: `setting:${id}`, group: words.settings, label: title, icon },
      isSearchedOnly: true,
      where: [page(href), SettingsKey],
      run: () => void navigate({ href }),
    };
  });
}
