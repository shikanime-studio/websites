import type { FileItem } from "../../lib/photos/fs";
import {
  MetadataList,
  MetadataListItem,
} from "@astryxdesign/core/MetadataList";
import { useAtomSuspense, useAtomValue } from "@effect/atom-react";
import { formattingTag, useLanguage } from "@shikanime-studio/design/i18n";
import { formatBytes } from "@shikanime-studio/preview";
import { useWords } from "../../i18n/messages";
import { editedSizeAtom } from "../../lib/crop/crop-atoms";
import { toolIcon } from "../../lib/icons";
import { fileAtom } from "../../lib/photos/photo-atoms";
import { CollapsibleSection } from "../controls/CollapsibleSection";
import { RemovePhoto } from "../projects/RemovePhoto";

/** What the file is, and how large. */
export function GeneralSection({ fileItem }: { fileItem: FileItem }) {
  const t = useWords();
  const { name } = fileItem;
  const language = useLanguage();
  const file = useAtomSuspense(fileAtom(fileItem)).value;
  const size = useAtomValue(editedSizeAtom);

  if (!file) return null;

  return (
    <CollapsibleSection
      title={t("info")}
      id="sidebarSectionCollapsedInfo"
      icon={toolIcon("info")}
    >
      <MetadataList>
        <MetadataListItem label={t("info.name")}>
          <span className="text-sm font-medium break-all" title={name}>
            {name}
          </span>
        </MetadataListItem>

        {size && (
          <MetadataListItem label={t("info.dimensions")}>
            <span className="text-sm font-medium">
              {size.width} × {size.height}
            </span>
          </MetadataListItem>
        )}

        <MetadataListItem label={t("info.size")}>
          <span className="text-sm font-medium">
            {formatBytes(file.size, formattingTag[language])}
          </span>
        </MetadataListItem>
      </MetadataList>
      <RemovePhoto fileItem={fileItem} />
    </CollapsibleSection>
  );
}
