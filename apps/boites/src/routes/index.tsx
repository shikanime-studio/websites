import { createFileRoute } from "@tanstack/react-router";
import { FolderPage } from "../components/files/FolderPage";
import { shownInAddress } from "../lib/files/shown-in-address";

/** The top folder. Who is not signed in reads what Boites is. */
export const Route = createFileRoute("/")({
  validateSearch: shownInAddress,
  ssr: false,
  component: FilesRoute,
});

function FilesRoute() {
  return <FolderPage path="" />;
}
