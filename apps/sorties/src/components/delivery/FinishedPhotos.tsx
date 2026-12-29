import type { FileEntry } from "@shikanime-studio/vfs";
import { useWords } from "../../i18n/messages";
import { pictureUrl } from "../../lib/delivery/folder-atoms";
import { Panel } from "../pages/Panel";

/** What came back from Fade, to look at. */
export function FinishedPhotos({
  files,
  project,
}: {
  files: readonly FileEntry[];
  project: string;
}) {
  const t = useWords();
  return (
    <Panel
      aside={<span className="studio-label">{files.length}</span>}
      label={t("folder.finished")}
    >
      <div className="grid grid-cols-2 gap-px sm:grid-cols-3">
        {files.map((file) => (
          <a
            href={pictureUrl(project, file)}
            key={file.id}
            rel="noopener"
            target="_blank"
          >
            <img
              alt={file.name}
              className="aspect-square w-full object-cover"
              loading="lazy"
              src={pictureUrl(project, file)}
            />
          </a>
        ))}
      </div>
    </Panel>
  );
}
