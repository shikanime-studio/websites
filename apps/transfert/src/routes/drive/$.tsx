import { currentLanguage } from "@shikanime-studio/design/i18n";
import { createFileRoute } from "@tanstack/react-router";
import { DrivePage } from "../../components/drive/DrivePage";
import { wordIn } from "../../i18n/messages";
import { ownDrive } from "../../lib/drive/drive-place";

/** The address names every folder on the way, so going back goes up. */
export const Route = createFileRoute("/drive/$")({
  // It shows private files only, which are asked for by the page itself.
  validateSearch: (search: {
    open?: unknown;
    google?: unknown;
  }): { open?: string; google?: "refused" } => ({
    ...(search.open === undefined ? {} : { open: String(search.open) }),
    ...(search.google === "refused" ? { google: "refused" } : {}),
  }),
  ssr: false,
  head: () => ({
    meta: [{ title: `${wordIn(currentLanguage(), "nav.drive")} | Transfert` }],
  }),
  component: DriveRoute,
});

function DriveRoute() {
  return <DrivePage path={Route.useParams()._splat ?? ""} place={ownDrive} />;
}
