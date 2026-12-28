import type { FileItem } from "../../lib/photos/fs";
import {
  MetadataList,
  MetadataListItem,
} from "@astryxdesign/core/MetadataList";
import { Text } from "@astryxdesign/core/Text";
import { useAtomSuspense } from "@effect/atom-react";
import { formattingTag, useLanguage } from "@shikanime-studio/design/i18n";
import { cameraOf } from "@shikanime-studio/images";
import { use } from "react";
import { useWords } from "../../i18n/messages";
import { AloneContext } from "../../lib/alone-context";
import { toolIcon } from "../../lib/icons";
import { exifAtom } from "../../lib/photos/photo-atoms";
import { shutterOf } from "../../lib/photos/shutter";
import { CollapsibleSection } from "../controls/CollapsibleSection";

/** The same in every language. */
const Iso = "ISO";

/** What the photo was taken with. */
export function CameraSection({ fileItem }: { fileItem: FileItem }) {
  const t = useWords();
  const exifData = useAtomSuspense(exifAtom(fileItem)).value;

  const isAlone = use(AloneContext);
  const numbers = new Intl.NumberFormat(formattingTag[useLanguage()]);
  if (exifData.length === 0) {
    return isAlone ? <Text type="supporting">{t("info.noCamera")}</Text> : null;
  }

  const { make, model, lens, iso, aperture, exposureSeconds, focalLengthMm } =
    cameraOf(exifData);
  const facts = [
    [t("info.camera"), [make, model].filter(Boolean).join(" ")],
    [t("info.lens"), lens],
    [t("info.aperture"), aperture && `f/${numbers.format(aperture)}`],
    [t("info.shutter"), exposureSeconds && shutterOf(exposureSeconds, numbers)],
    [Iso, iso],
    [t("info.focal"), focalLengthMm && `${numbers.format(focalLengthMm)}mm`],
  ] as const;

  return (
    <CollapsibleSection
      title={t("info.camera")}
      id="sidebarSectionCollapsedCamera"
      icon={toolIcon("camera")}
    >
      <MetadataList>
        {facts.map(
          ([label, value]) =>
            value && (
              <MetadataListItem key={label} label={label}>
                <span className="text-sm font-medium">{value}</span>
              </MetadataListItem>
            ),
        )}
      </MetadataList>
    </CollapsibleSection>
  );
}
