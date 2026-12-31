import type { Searched } from "@shikanime-studio/foundation/search";
import type { ReactNode } from "react";
import { AppHeader } from "@shikanime-studio/foundation/header";
import { useAppHotkeys } from "@tanstack/react-hotkeys";
import { useProjectsHome } from "../../hooks/projects/useProjectsHome";
import { useNavbarLinks } from "../../hooks/workspace/useNavbarLinks";
import { useWords } from "../../i18n/messages";
import { ACCOUNTS_SITE } from "../../lib/config";
import { SearchedProjects } from "../projects/SearchedProjects";

/** The header of every app, on the editor and every other page of Fade. */
export function Navbar({
  search = "",
  actions,
  isHome = false,
  place,
  searched = SearchedProjects,
}: {
  /** Of the address, to lead back to where one was. */
  search?: string;
  /** The editor's own keys. */
  actions?: ReactNode;
  isHome?: boolean;
  /** The place that is open, in the editor. */
  place?: string;
  /** What the search finds, when that is not the projects. */
  searched?: Searched;
}) {
  const t = useWords();
  const { hotkey = null } = useAppHotkeys().search;
  return (
    <AppHeader
      accountsSite={ACCOUNTS_SITE}
      actions={actions}
      app="fade"
      home={useProjectsHome(isHome)}
      links={useNavbarLinks(search, place)}
      searched={searched}
      searchHint={t("search.hint")}
      searchHotkey={hotkey}
      settings={`/settings${search}`}
    />
  );
}
