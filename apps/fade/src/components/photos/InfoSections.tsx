import type { FileItem } from "../../lib/photos/fs";
import {
  MetadataList,
  MetadataListItem,
} from "@astryxdesign/core/MetadataList";
import { Text } from "@astryxdesign/core/Text";
import { useAtomSuspense, useAtomValue } from "@effect/atom-react";
import { formattingTag, useLanguage } from "@shikanime-studio/design/i18n";
import {
  ExposureTimeTagId,
  FNumberTagId,
  FocalLengthTagId,
  ISOTagId,
  LensModelTagId,
  MakeTagId,
  ModelTagId,
} from "@shikanime-studio/images";
import { FileIcon, formatBytes, mediaTypeOf } from "@shikanime-studio/preview";
import { use } from "react";
import { useWords } from "../../i18n/messages";
import { AloneContext } from "../../lib/alone-context";
import { editedSizeAtom } from "../../lib/crop/crop-atoms";
import { exifAtom, fileAtom } from "../../lib/photos/photo-atoms";
import { CollapsibleSection } from "../CollapsibleSection";
import { toolIcon } from "../icons";
import { RemovePhoto } from "../projects/RemovePhoto";

/** The same in every language. */
const Iso = "ISO";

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
          <span className="text-sm font-medium">{formatBytes(file.size, formattingTag[language])}</span>
        </MetadataListItem>
      </MetadataList>
      <RemovePhoto fileItem={fileItem} />
    </CollapsibleSection>
  );
}

export function CameraSection({ fileItem }: { fileItem: FileItem }) {
  const t = useWords();
  const exifData = useAtomSuspense(exifAtom(fileItem)).value;

  const isAlone = use(AloneContext);
  const numbers = new Intl.NumberFormat(formattingTag[useLanguage()]);
  if (exifData.length === 0) {
    return isAlone ? (
      <Text type="supporting">{t("info.noCamera")}</Text>
    ) : null;
  }

  const tags = Object.fromEntries(exifData.map((e) => [e.tagId, e.value]));

  const make = tags[MakeTagId] as string | undefined;
  const model = tags[ModelTagId] as string | undefined;
  const lensModel = tags[LensModelTagId] as string | undefined;
  const fNumber = tags[FNumberTagId] as number | undefined;
  const exposureTime = tags[ExposureTimeTagId] as number | undefined;
  const iso = tags[ISOTagId] as number | undefined;
  const focalLength = tags[FocalLengthTagId] as number | undefined;

  return (
    <CollapsibleSection
      title={t("info.camera")}
      id="sidebarSectionCollapsedCamera"
      icon={toolIcon("camera")}
    >
      <MetadataList>
        {(make ?? model) && (
          <MetadataListItem label={t("info.camera")}>
            <span className="text-sm font-medium">
              {[make, model].filter(Boolean).join(" ")}
            </span>
          </MetadataListItem>
        )}

        {lensModel && (
          <MetadataListItem label={t("info.lens")}>
            <span className="text-sm font-medium">{lensModel}</span>
          </MetadataListItem>
        )}

        <div className="grid grid-cols-2 gap-4">
          {fNumber && (
            <MetadataListItem label={t("info.aperture")}>
              <span className="text-sm font-medium">
                f/{numbers.format(fNumber)}
              </span>
            </MetadataListItem>
          )}

          {exposureTime && (
            <MetadataListItem label={t("info.shutter")}>
              <span className="text-sm font-medium">
                {exposureTime >= 1
                  ? numbers.format(exposureTime)
                  : `1/${Math.round(1 / exposureTime).toString()}`}
                s
              </span>
            </MetadataListItem>
          )}

          {iso && (
            <MetadataListItem label={Iso}>
              <span className="text-sm font-medium">{iso}</span>
            </MetadataListItem>
          )}

          {focalLength && (
            <MetadataListItem label={t("info.focal")}>
              <span className="text-sm font-medium">{`${numbers.format(focalLength)}mm`}</span>
            </MetadataListItem>
          )}
        </div>
      </MetadataList>
    </CollapsibleSection>
  );
}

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
            <FileIcon type={mediaTypeOf(sidecarItem.name, sidecarItem.mimeType)} className="h-4 w-4" />
            <span className="truncate">{sidecarItem.name}</span>
          </div>
        ))}
      </div>
    </CollapsibleSection>
  );
}
