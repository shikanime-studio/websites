import type { ExportFormat } from "@shikanime-studio/images";
import type { MessageKey } from "../../i18n/messages";
import { Button } from "@astryxdesign/core/Button";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@astryxdesign/core/SegmentedControl";
import { Selector } from "@astryxdesign/core/Selector";
import { Text } from "@astryxdesign/core/Text";
import { useAtom, useAtomValue } from "@effect/atom-react";
import { ExportFormatSchema, fitSize } from "@shikanime-studio/images";
import { Cause, Predicate, Schema } from "effect";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useId } from "react";
import { useWords } from "../../i18n/messages";
import { editedSizeAtom } from "../../lib/crop/crop-atoms";
import {
  connectedDriveAtom,
  driveFolderAtom,
  exportToDriveAtom,
  isDriveConnectedAtom,
} from "../../lib/drive/drive-atoms";
import { exportAtom, exportOptionsAtom } from "../../lib/export/export-atoms";
import { hasNoGpuAtom } from "../../lib/photos/gallery-atoms";
import { ConnectGoogle } from "../drive/ConnectGoogle";
import { Slider } from "../Slider";
import { OffNotice } from "../workspace/OffNotice";

const isFormat = Schema.is(ExportFormatSchema);
const Formats: Readonly<Record<ExportFormat, string>> = {
  "image/jpeg": "JPEG",
  "image/webp": "WebP",
  "image/png": "PNG",
};

const FullSize = "full";
const Sizes = [FullSize, "4096", "2048", "1080"];

/** The photo with its edits, as a file of its own. */
export function ExportSection() {
  const t = useWords();
  const [options, setOptions] = useAtom(exportOptionsAtom);
  const [result, run] = useAtom(exportAtom);
  const isDriveConnected = useAtomValue(isDriveConnectedAtom);
  const [sent, send] = useAtom(exportToDriveAtom);
  const size = useAtomValue(editedSizeAtom);
  const hasNoGpu = useAtomValue(hasNoGpuAtom);
  const noGpu = useId();
  const describedBy = hasNoGpu ? noGpu : undefined;
  const { type, quality, longEdge } = options;
  const final = size && fitSize(size.width, size.height, longEdge ?? Infinity);

  return (
    <div className="flex flex-col gap-5">
      <OffNotice />
      <SegmentedControl
        label={t("export.format")}
        value={type}
        onChange={(value) => {
          if (isFormat(value)) setOptions({ ...options, type: value });
        }}
      >
        {Object.entries(Formats).map(([value, label]) => (
          <SegmentedControlItem key={value} value={value} label={label} />
        ))}
      </SegmentedControl>
      {type !== "image/png" && (
        <Slider
          label={t("export.quality")}
          min={0.1}
          max={1}
          step={0.01}
          value={quality}
          onChange={(value) => setOptions({ ...options, quality: value })}
        />
      )}
      <Selector
        label={t("export.longest")}
        options={Sizes.map((value) => ({
          value,
          label:
            value === FullSize
              ? t("export.full")
              : t("export.pixels", { size: value }),
        }))}
        value={longEdge ? String(longEdge) : FullSize}
        onChange={(value) =>
          setOptions({
            ...{ type, quality },
            ...(value && value !== FullSize && { longEdge: Number(value) }),
          })
        }
      />
      {final && (
        <Text type="label">
          {t("export.size", { width: final.width, height: final.height })}
        </Text>
      )}
      <Button
        aria-describedby={describedBy}
        variant="primary"
        label={t("export.photo")}
        isLoading={result.waiting}
        isDisabled={!final}
        onClick={() => run(options)}
      />
      {isDriveConnected && (
        <Button
          aria-describedby={describedBy}
          variant="secondary"
          label={t("export.drive")}
          isLoading={sent.waiting}
          isDisabled={!final}
          onClick={() => send(options)}
        />
      )}
      {hasNoGpu && (
        <p id={noGpu} className="text-secondary m-0 text-xs">
          {t("export.noGpu")}
        </p>
      )}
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

/** What went wrong, by what to tell someone. */
const Failures = [
  ["OutOfGpuMemory", "export.OutOfGpuMemory"],
  ["ExportFailed", "export.ExportFailed"],
  ["Full", "sync.Full"],
  ["Unavailable", "drive.noAnswer"],
] as const;

function failureOf(cause: Cause.Cause<unknown>): MessageKey {
  const error = Cause.squash(cause);
  const known = Failures.find(([tag]) => Predicate.isTagged(error, tag));
  return known?.[1] ?? "export.failed";
}

function ExportStatus() {
  const t = useWords();
  const result = useAtomValue(exportAtom);
  if (result.waiting) return null;
  return AsyncResult.match(result, {
    onInitial: () => null,
    onSuccess: ({ value }) =>
      value && <Text>{t("export.saved", { name: value })}</Text>,
    onFailure: ({ cause }) => <Text>{t(failureOf(cause))}</Text>,
  });
}

function DriveStatus() {
  const t = useWords();
  const result = useAtomValue(exportToDriveAtom);
  const connected = useAtomValue(connectedDriveAtom);
  const kind = useAtomValue(driveFolderAtom)?.kind ?? connected ?? "studio";
  if (result.waiting) return null;
  return AsyncResult.match(result, {
    onInitial: () => null,
    onSuccess: ({ value }) =>
      value && (
        <Text>
          {t(value.isWaiting ? "export.keptDrive" : "export.savedDrive", {
            name: value.name,
          })}
        </Text>
      ),
    onFailure: ({ cause }) =>
      Predicate.isTagged(Cause.squash(cause), "Denied") ? (
        <>
          <Text>{t(`drive.signedOut.${kind}`)}</Text>
          {kind === "google" && <ConnectGoogle />}
        </>
      ) : (
        <Text>{t(failureOf(cause))}</Text>
      ),
  });
}
