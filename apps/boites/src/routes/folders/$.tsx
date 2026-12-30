import { currentLanguage } from "@shikanime-studio/design/i18n";
import { createFileRoute } from "@tanstack/react-router";
import { FolderPage } from "../../components/files/FolderPage";
import { wordIn } from "../../i18n/messages";
import { shownInAddress } from "../../lib/files/shown-in-address";

/** The address names every folder on the way, so going back goes up. */
export const Route = createFileRoute("/folders/$")({
  // It shows private files only, which are asked for by the page itself.
  validateSearch: shownInAddress,
  ssr: false,
  head: () => ({
    meta: [{ title: `${wordIn(currentLanguage(), "nav.files")} | Boites` }],
  }),
  component: FolderRoute,
});

function FolderRoute() {
  return <FolderPage path={Route.useParams()._splat ?? ""} />;
}
