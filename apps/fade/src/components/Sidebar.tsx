import type { FileItem } from "../lib/fs";
import { Card } from "@astryxdesign/core/Card";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { IconButton } from "@astryxdesign/core/IconButton";
import {
  MetadataList,
  MetadataListItem,
} from "@astryxdesign/core/MetadataList";
import { Spinner } from "@astryxdesign/core/Spinner";
import { colorVars } from "@astryxdesign/core/theme/tokens.stylex";
import { useAtomSet, useAtomSuspense, useAtomValue } from "@effect/atom-react";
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
import * as stylex from "@stylexjs/stylex";
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Info,
} from "lucide-react";
import { Activity, Suspense } from "react";
import { useGallery } from "../hooks/useGallery";
import { editedSizeAtom } from "../lib/crop-atoms";
import { exifAtom, fileAtom } from "../lib/photo-atoms";
import { settingActionAtom, settingsAtom } from "../lib/settings";
import { CollapsibleSection } from "./CollapsibleSection";
import { CopySection } from "./CopySection";
import { CropSection } from "./CropSection";
import { DriveSection } from "./DriveSection";
import { Histogram } from "./Histogram";
import { HistorySection } from "./HistorySection";
import { ModuleSections } from "./ModuleSections";
import { OverlaysSection } from "./OverlaysSection";
import { PresetsSection } from "./PresetsSection";
import { RemovePhoto } from "./RemovePhoto";
import { RetouchSection } from "./RetouchSection";

const styles = stylex.create({
  figure: {
    alignItems: "center",
    display: "flex",
    justifyContent: "center",
    marginBlockEnd: 20,
    overflow: "hidden",
  },
  // A small tab that sits across the panel's edge.
  handle: {
    borderInlineEndStyle: "solid",
    borderInlineEndWidth: 1,
    borderColor: colorVars["--color-border"],
    height: 32,
    insetBlockStart: "50%",
    insetInlineStart: -12,
    minHeight: 0,
    position: "absolute",
    transform: "translateY(-50%)",
    width: 24,
    zIndex: 5,
  },
});

export function Sidebar() {
  const { selectedFile } = useGallery();
  const settings = useAtomValue(settingsAtom);
  const setSetting = useAtomSet(settingActionAtom);
  const isCollapsed = settings.sidebarCollapsed ?? false;

  return (
    <aside
      className={`bg-surface border-border relative shrink-0 border-l transition-all duration-250 ${
        isCollapsed ? "w-8" : "w-70"
      }`}
    >
      <IconButton
        xstyle={styles.handle}
        variant="secondary"
        size="sm"
        label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
        onClick={() => {
          setSetting({
            _tag: "set",
            id: "sidebarCollapsed",
            value: !isCollapsed,
          });
        }}
        icon={
          isCollapsed ? (
            <ChevronLeft className="h-4 w-4" />
          ) : (
            <ChevronRight className="h-4 w-4" />
          )
        }
      />

      <Activity mode={isCollapsed ? "hidden" : "visible"}>
        <div className="h-full overflow-y-auto p-4">
          <Suspense
            fallback={
              <div className="flex h-full items-center justify-center py-10">
                <Spinner size="md" shade="subtle" />
              </div>
            }
          >
            {selectedFile ? (
              <SidebarContent fileItem={selectedFile} />
            ) : (
              <EmptySidebar />
            )}
          </Suspense>
        </div>
      </Activity>
    </aside>
  );
}

function EmptySidebar() {
  return <EmptyState title="No image selected" isCompact />;
}

function SidebarContent({ fileItem }: { fileItem: FileItem }) {
  return (
    <>
      <GeneralSection fileItem={fileItem} />
      <DriveSection />
      <CropSection />
      <RetouchSection />
      <OverlaysSection />
      <PresetsSection />
      <CopySection />
      <ModuleSections />
      <HistorySection />
      <CameraSection fileItem={fileItem} />
      <GroupedFilesSection fileItem={fileItem} />
    </>
  );
}

export function GeneralSection({ fileItem }: { fileItem: FileItem }) {
  const { name } = fileItem;
  const file = useAtomSuspense(fileAtom(fileItem)).value;
  const size = useAtomValue(editedSizeAtom);

  if (!file) return null;

  return (
    <CollapsibleSection
      title="Info"
      id="sidebarSectionCollapsedInfo"
      icon={Info}
    >
      <Card height={128} padding={0} xstyle={styles.figure}>
        {fileItem.mimeType?.startsWith("image/") ? (
          <Histogram />
        ) : (
          <div className="flex h-full w-full items-center justify-center">
            <FileIcon type={mediaTypeOf(fileItem.name, fileItem.mimeType)} className="h-8 w-8 opacity-50" />
          </div>
        )}
      </Card>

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

  if (exifData.length === 0) return null;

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
      icon={Camera}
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

  if (sidecars.length === 0) return null;

  return (
    <CollapsibleSection
      title="Grouped Files"
      id="sidebarSectionCollapsedGroupedFiles"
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
