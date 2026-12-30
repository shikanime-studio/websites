import type { ReactNode } from "react";
import { AppHeader } from "@shikanime-studio/app/header";
import { useProjectsHome } from "../../hooks/projects/useProjectsHome";
import { usePlaceLinks } from "../../hooks/workspace/usePlaceLinks";
import { ACCOUNTS_SITE } from "../../lib/config";
import { signInPage } from "../../lib/studio";
import { BackToPhotos } from "./BackToPhotos";

/** The header of every app, on the editor and every other page of Fade. */
export function Navbar({
  search = "",
  actions = <BackToPhotos search={search} />,
  isHome = false,
  place,
}: {
  /** Of the address, to lead back to where one was. */
  search?: string;
  /** The editor's own keys. */
  actions?: ReactNode;
  isHome?: boolean;
  /** The place that is open, in the editor. */
  place?: string;
}) {
  return (
    <AppHeader
      accountsSite={ACCOUNTS_SITE}
      actions={actions}
      app="fade"
      home={useProjectsHome(isHome)}
      links={usePlaceLinks(place)}
      settings={`/settings${search}`}
      signInPage={signInPage}
    />
  );
}
