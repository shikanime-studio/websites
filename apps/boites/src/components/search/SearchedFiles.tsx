import type { SearchedProps } from "@shikanime-studio/foundation/search";
import { useAtomValue } from "@effect/atom-react";
import { useStudioUser } from "@shikanime-studio/foundation/auth/client";
import { useSectionEntries } from "@shikanime-studio/foundation/search/sections";
import { useNavigate } from "@tanstack/react-router";
import { getOrElse } from "effect/reactivity/AsyncResult";
import { FileIcon, FolderClosed, HardDrive } from "lucide-react";
import { useWords } from "../../i18n/messages";
import { foundAddress, whereabouts } from "../../lib/files/addresses";
import { withPaths } from "../../lib/search/names";
import { everythingAtom } from "../../lib/search/names-atoms";

/** What the search finds in Boites: every file and folder, and its settings. */
export function SearchedFiles({ children }: SearchedProps) {
  const t = useWords();
  const settings = useSectionEntries([
    { id: "storage", title: t("storage.section"), icon: <HardDrive /> },
  ]);
  return useStudioUser() ? (
    <OwnFiles>{(files) => children([...files, ...settings])}</OwnFiles>
  ) : (
    children(settings)
  );
}

function OwnFiles({ children }: SearchedProps) {
  const t = useWords();
  const navigate = useNavigate();
  const everything = getOrElse(useAtomValue(everythingAtom), () => null);
  const files = everything ? withPaths(everything.placed, everything.root) : [];
  return children(
    files.map((found) => ({
      ...{ id: `entry:${found.entry.id}`, group: t("nav.files") },
      label: found.entry.name,
      detail: found.path.map(({ name }) => name).join(" / "),
      icon: found.entry.kind === "folder" ? <FolderClosed /> : <FileIcon />,
      isSearchedOnly: true,
      where: whereabouts(found),
      run: () => void navigate({ href: foundAddress(found) }),
    })),
  );
}
