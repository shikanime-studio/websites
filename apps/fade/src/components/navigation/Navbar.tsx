import type { ReactNode } from "react";
import { AppHeader } from "@shikanime-studio/foundation/header";
import { useModulesLink } from "../../hooks/plugins/useModulesLink";
import { useProjectsHome } from "../../hooks/projects/useProjectsHome";
import { usePlaceLinks } from "../../hooks/workspace/usePlaceLinks";
import { ACCOUNTS_SITE } from "../../lib/config";

/** The header of every app, on the editor and every other page of Fade. */
export function Navbar({
  search = "",
  actions,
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
  const places = usePlaceLinks(place);
  const modules = useModulesLink(search);
  return (
    <AppHeader
      accountsSite={ACCOUNTS_SITE}
      actions={actions}
      app="fade"
      home={useProjectsHome(isHome)}
      links={places}
      more={[modules]}
      settings={`/settings${search}`}
    />
  );
}
