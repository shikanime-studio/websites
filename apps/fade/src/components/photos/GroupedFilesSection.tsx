import type { FileItem } from "../../lib/photos/fs";
import { FileIcon, mediaTypeOf } from "@shikanime-studio/preview";
import { useWords } from "../../i18n/messages";
import { toolIcon } from "../../lib/icons";
import { CollapsibleSection } from "../controls/CollapsibleSection";

/** The files that belong to this one. */
export function GroupedFilesSection({ fileItem }: { fileItem: FileItem }) {
  const t = useWords();
  const { sidecars } = fileItem;

  return (
    <CollapsibleSection
      title={t("info.grouped")}
      id="sidebarSectionCollapsedGroupedFiles"
      icon={toolIcon("files")}
    >
      <div className="flex flex-col gap-2">
        {sidecars.map((sidecarItem) => (
          <div
            key={sidecarItem.name}
            className="flex items-center gap-2 text-sm opacity-70"
          >
            <FileIcon
              type={mediaTypeOf(sidecarItem.name, sidecarItem.mimeType)}
              className="h-4 w-4"
            />
            <span className="truncate">{sidecarItem.name}</span>
          </div>
        ))}
      </div>
    </CollapsibleSection>
  );
}
