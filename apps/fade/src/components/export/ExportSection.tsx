import { Text } from "@astryxdesign/core/Text";
import { useAtomValue } from "@effect/atom-react";
import { fitSize, longEdgeOf } from "@shikanime-studio/images";
import { useId } from "react";
import { useWords } from "../../i18n/messages";
import { editedSizeAtom } from "../../lib/crop/crop-atoms";
import { isDriveConnectedAtom } from "../../lib/drive/drive-atoms";
import { hasDestinationAtom } from "../../lib/drive/shared-atoms";
import {
  exportedItemsAtom,
  settledOptionsAtom,
} from "../../lib/export/export-atoms";
import { hasNoGpuAtom } from "../../lib/photos/gallery-atoms";
import { Lacking } from "../compatibility/Lacking";
import { OffNotice } from "../workspace/OffNotice";
import { ColorChoice } from "./ColorChoice";
import { DriveStatus } from "./DriveStatus";
import { ExportStatus } from "./ExportStatus";
import { FormatChoice } from "./FormatChoice";
import { KeptRelease } from "./KeptRelease";
import { LightChoice } from "./LightChoice";
import { MoreChoices } from "./MoreChoices";
import { QualityChoice } from "./QualityChoice";
import { SaveHere } from "./SaveHere";
import { SaveToDrive } from "./SaveToDrive";
import { SendBack } from "./SendBack";
import { SendLink } from "./SendLink";
import { SizeChoice } from "./SizeChoice";

/** Photos with their edits, each as a file of its own. */
export function ExportSection() {
  const t = useWords();
  const { resize } = useAtomValue(settledOptionsAtom);
  const size = useAtomValue(editedSizeAtom);
  const final =
    size && fitSize(size.width, size.height, longEdgeOf(size, resize));
  const isAlone = useAtomValue(exportedItemsAtom).length === 1;
  const hasNoGpu = useAtomValue(hasNoGpuAtom);
  const hasDestination = useAtomValue(hasDestinationAtom);
  const isDriveConnected = useAtomValue(isDriveConnectedAtom);
  const noGpu = useId();
  const save = {
    describedBy: hasNoGpu ? noGpu : undefined,
    isReady: Boolean(final),
  };
  return (
    <div className="flex flex-col gap-4">
      <OffNotice />
      <FormatChoice />
      <QualityChoice />
      <ColorChoice />
      <LightChoice />
      <SizeChoice />
      {final && isAlone && (
        <Text type="label">
          {t("export.size", { width: final.width, height: final.height })}
        </Text>
      )}
      <MoreChoices />
      {hasDestination && <SendBack {...save} />}
      <SaveHere {...save} variant={hasDestination ? "secondary" : "primary"} />
      {isDriveConnected && <SaveToDrive {...save} />}
      <SendLink {...save} />
      {hasNoGpu && (
        <Lacking feature="edits" id={noGpu} what={t("export.noGpu")} />
      )}
      <div role="status" aria-label={t("releases")}>
        <KeptRelease />
      </div>
      <div role="status" aria-label={t("export.result")}>
        <ExportStatus />
      </div>
      {isDriveConnected && (
        <div role="status" aria-label={t("export.driveResult")}>
          <DriveStatus />
        </div>
      )}
    </div>
  );
}
