import { createFileRoute } from "@tanstack/react-router";
import { FolderPage } from "../components/files/FolderPage";
import { filesSearch } from "../lib/files/files-search";

/** The top folder. Who is not signed in reads what Boites is. */
export const Route = createFileRoute("/")({
  validateSearch: filesSearch,
  ssr: false,
  component: FilesRoute,
});

function FilesRoute() {
  return <FolderPage path="" />;
}
