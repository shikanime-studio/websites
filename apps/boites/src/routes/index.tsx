import { createFileRoute } from "@tanstack/react-router";
import { FolderPage } from "../components/files/FolderPage";
import { openInAddress } from "../lib/files/open-in-address";

/** The top folder. Who is not signed in reads what Boites is. */
export const Route = createFileRoute("/")({
  validateSearch: openInAddress,
  ssr: false,
  component: FilesRoute,
});

function FilesRoute() {
  return <FolderPage path="" />;
}
