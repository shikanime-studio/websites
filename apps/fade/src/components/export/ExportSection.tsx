import { Text } from "@astryxdesign/core/Text";
import { useAtomValue } from "@effect/atom-react";
import { fitSize, longEdgeOf } from "@shikanime-studio/images";
import { useWords } from "../../i18n/messages";
import { editedSizeAtom } from "../../lib/crop/crop-atoms";
import { isDriveConnectedAtom } from "../../lib/drive/drive-atoms";
import { hasDestinationAtom } from "../../lib/drive/shared-atoms";
import {
  exportedItemsAtom,
  settledOptionsAtom,
} from "../../lib/export/export-atoms";
import { Needing } from "../attention/Needing";
import { ColorChoice } from "./ColorChoice";
import { DriveStatus } from "./DriveStatus";
import { ExportStatus } from "./ExportStatus";
import { FormatChoice } from "./FormatChoice";
import { KeptRelease } from "./KeptRelease";
import { LayersChoice } from "./LayersChoice";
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
  const hasDestination = useAtomValue(hasDestinationAtom);
  const isDriveConnected = useAtomValue(isDriveConnectedAtom);
  return (
    <div className="flex flex-col gap-4">
      <FormatChoice />
      <QualityChoice />
      <ColorChoice />
      <LightChoice />
      <LayersChoice />
      <SizeChoice />
      {final && isAlone && (
        <Text type="label">
          {t("export.size", { width: final.width, height: final.height })}
        </Text>
      )}
      <MoreChoices />
      <Needing of="edits">
        {({ isDisabled, "aria-describedby": describedBy }) => {
          const save = { describedBy, isReady: !isDisabled && Boolean(final) };
          return (
            <>
              {hasDestination && <SendBack {...save} />}
              <SaveHere
                {...save}
                variant={hasDestination ? "secondary" : "primary"}
              />
              {isDriveConnected && <SaveToDrive {...save} />}
              <SendLink {...save} />
            </>
          );
        }}
      </Needing>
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
