import type { FileItem } from "../lib/fs";
import {
  MetadataList,
  MetadataListItem,
} from "@astryxdesign/core/MetadataList";
import { Text } from "@astryxdesign/core/Text";
import { useAtomSuspense, useAtomValue } from "@effect/atom-react";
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
import { AloneContext } from "../lib/alone-context";
import { editedSizeAtom } from "../lib/crop-atoms";
import { exifAtom, fileAtom } from "../lib/photo-atoms";
import { CollapsibleSection } from "./CollapsibleSection";
import { toolIcon } from "./icons";
import { RemovePhoto } from "./RemovePhoto";

export function GeneralSection({ fileItem }: { fileItem: FileItem }) {
  const { name } = fileItem;
  const file = useAtomSuspense(fileAtom(fileItem)).value;
  const size = useAtomValue(editedSizeAtom);

  if (!file) return null;

  return (
    <CollapsibleSection
      title="Info"
      id="sidebarSectionCollapsedInfo"
      icon={toolIcon("info")}
    >
      <MetadataList>
        <MetadataListItem label="Filename">
          <span className="text-sm font-medium break-all" title={name}>
            {name}
          </span>
        </MetadataListItem>

        {size && (
          <MetadataListItem label="Dimensions">
            <span className="text-sm font-medium">
              {size.width} × {size.height}
            </span>
          </MetadataListItem>
        )}

        <MetadataListItem label="File Size">
          <span className="text-sm font-medium">{formatBytes(file.size)}</span>
        </MetadataListItem>
      </MetadataList>
      <RemovePhoto fileItem={fileItem} />
    </CollapsibleSection>
  );
}

export function CameraSection({ fileItem }: { fileItem: FileItem }) {
  const exifData = useAtomSuspense(exifAtom(fileItem)).value;

  const isAlone = use(AloneContext);
  if (exifData.length === 0) {
    return isAlone ? (
      <Text type="supporting">This file does not say how it was taken.</Text>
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
      title="Camera"
      id="sidebarSectionCollapsedCamera"
      icon={toolIcon("camera")}
    >
      <MetadataList>
        {(make ?? model) && (
          <MetadataListItem label="Camera">
            <span className="text-sm font-medium">
              {[make, model].filter(Boolean).join(" ")}
            </span>
          </MetadataListItem>
        )}

        {lensModel && (
          <MetadataListItem label="Lens">
            <span className="text-sm font-medium">{lensModel}</span>
          </MetadataListItem>
        )}

        <div className="grid grid-cols-2 gap-4">
          {fNumber && (
            <MetadataListItem label="Aperture">
              <span className="text-sm font-medium">f/{fNumber}</span>
            </MetadataListItem>
          )}

          {exposureTime && (
            <MetadataListItem label="Shutter">
              <span className="text-sm font-medium">
                {exposureTime >= 1
                  ? exposureTime
                  : `1/${Math.round(1 / exposureTime).toString()}`}
                s
              </span>
            </MetadataListItem>
          )}

          {iso && (
            <MetadataListItem label="ISO">
              <span className="text-sm font-medium">{iso}</span>
            </MetadataListItem>
          )}

          {focalLength && (
            <MetadataListItem label="Focal Length">
              <span className="text-sm font-medium">{focalLength}mm</span>
            </MetadataListItem>
          )}
        </div>
      </MetadataList>
    </CollapsibleSection>
  );
}

export function GroupedFilesSection({ fileItem }: { fileItem: FileItem }) {
  const { sidecars } = fileItem;

  return (
    <CollapsibleSection
      title="Grouped Files"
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
