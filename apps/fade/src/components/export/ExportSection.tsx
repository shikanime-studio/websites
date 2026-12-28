import type { MessageKey } from "../../i18n/messages";
import type { Exported } from "../../lib/export/export-each";
import { Button } from "@astryxdesign/core/Button";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@astryxdesign/core/SegmentedControl";
import { Selector } from "@astryxdesign/core/Selector";
import { Text } from "@astryxdesign/core/Text";
import { useAtom, useAtomSet, useAtomValue } from "@effect/atom-react";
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
import {
  exportAtom,
  exportChoicesAtom,
  exportedItemsAtom,
  exportOptionsAtom,
  exportProgressAtom,
  exportScopeAtom,
  unwritableAtom,
  usedOptionsAtom,
} from "../../lib/export/export-atoms";
import { exporterOf } from "../../lib/export/exporters";
import { hasNoGpuAtom } from "../../lib/photos/gallery-atoms";
import { exportersAtom } from "../../lib/plugins/plugin-atoms";
import { ConnectAgain } from "../drive/ConnectAgain";
import { Slider } from "../Slider";
import { OffNotice } from "../workspace/OffNotice";

const isFormat = Schema.is(ExportFormatSchema);

const FullSize = "full";
const Sizes = [FullSize, "4096", "2048", "1080"];

const isScope = Schema.is(Schema.Literals(["one", "chosen", "all"]));

/** Whether it is the photo on screen, or several. Nothing to choose for one. */
function ScopeChoice() {
  const t = useWords();
  const choices = useAtomValue(exportChoicesAtom);
  const [scope, setScope] = useAtom(exportScopeAtom);
  if (choices.size < 2) return null;
  return (
    <SegmentedControl
      label={t("export.which")}
      value={scope}
      onChange={(value) => isScope(value) && setScope(value)}
    >
      {Array.from(choices, ([value, items]) => (
        <SegmentedControlItem
          key={value}
          value={value}
          label={t(`export.which.${value}`, { count: items.length })}
        />
      ))}
    </SegmentedControl>
  );
}

/** Photos with their edits, each as a file of its own. */
export function ExportSection() {
  const t = useWords();
  const options = useAtomValue(usedOptionsAtom);
  const setOptions = useAtomSet(exportOptionsAtom);
  const [result, run] = useAtom(exportAtom);
  const isDriveConnected = useAtomValue(isDriveConnectedAtom);
  const [sent, send] = useAtom(exportToDriveAtom);
  const size = useAtomValue(editedSizeAtom);
  const hasNoGpu = useAtomValue(hasNoGpuAtom);
  const count = useAtomValue(exportedItemsAtom).length;
  const isBusy = useAtomValue(exportProgressAtom) !== null;
  const noGpu = useId();
  const exporters = useAtomValue(exportersAtom);
  const unwritable = useAtomValue(unwritableAtom);
  const whyNot = useId();
  const describedBy = hasNoGpu ? noGpu : undefined;
  const { type, quality, longEdge } = options;
  const final = size && fitSize(size.width, size.height, longEdge ?? Infinity);

  return (
    <div className="flex flex-col gap-5">
      <OffNotice />
      <ScopeChoice />
      <SegmentedControl
        aria-describedby={unwritable.size > 0 ? whyNot : undefined}
        label={t("export.format")}
        value={type}
        onChange={(value) => {
          if (isFormat(value)) setOptions({ ...options, type: value });
        }}
      >
        {exporters.map(({ id, name }) => (
          <SegmentedControlItem
            key={id}
            value={id}
            label={name}
            isDisabled={unwritable.has(id)}
          />
        ))}
      </SegmentedControl>
      {unwritable.size > 0 && (
        <div id={whyNot} className="text-secondary text-xs">
          {Array.from(unwritable, ([id, advice]) => (
            <p key={id} className="m-0">
              {t(advice)}
            </p>
          ))}
        </div>
      )}
      {exporterOf(type).hasQuality && (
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
      {final && count === 1 && (
        <Text type="label">
          {t("export.size", { width: final.width, height: final.height })}
        </Text>
      )}
      <Button
        aria-describedby={describedBy}
        variant="primary"
        label={count > 1 ? t("export.photos", { count }) : t("export.photo")}
        isLoading={result.waiting}
        isDisabled={!final || (isBusy && !result.waiting)}
        onClick={() => run(options)}
      />
      {isDriveConnected && (
        <Button
          aria-describedby={describedBy}
          variant="secondary"
          label={t("export.drive")}
          isLoading={sent.waiting}
          isDisabled={!final || (isBusy && !sent.waiting)}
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
  ["ModelUnavailable", "people.noModel"],
  ["FindFailed", "people.failed"],
  ["Full", "sync.Full"],
  ["Unavailable", "drive.noAnswer"],
] as const;

function failureOf(cause: Cause.Cause<unknown>): MessageKey {
  const error = Cause.squash(cause);
  const known = Failures.find(([tag]) => Predicate.isTagged(error, tag));
  return known?.[1] ?? "export.failed";
}

/** How far an export of several photos is. One photo is quick. */
function ExportingStatus() {
  const t = useWords();
  const progress = useAtomValue(exportProgressAtom);
  if (!progress || progress.of < 2) return null;
  return (
    <Text>{t("export.exporting", { at: progress.at, of: progress.of })}</Text>
  );
}

/** One photo by its name, and several by how many there are. */
function ExportedText({
  exported: { saved, failed },
  one,
  many,
}: {
  exported: Exported;
  one: MessageKey;
  many: MessageKey;
}) {
  const t = useWords();
  const [name] = saved;
  if (failed === 0 && saved.length === 1 && name !== undefined) {
    return <Text>{t(one, { name })}</Text>;
  }
  return (
    <Text>
      {t(many, { count: saved.length })}
      {failed > 0 && ` ${t("export.notSaved", { count: failed })}`}
    </Text>
  );
}

function ExportStatus() {
  const t = useWords();
  const result = useAtomValue(exportAtom);
  if (result.waiting) return <ExportingStatus />;
  return AsyncResult.match(result, {
    onInitial: () => null,
    onSuccess: ({ value }) =>
      value && (
        <ExportedText
          exported={value}
          one="export.saved"
          many="export.savedMany"
        />
      ),
    onFailure: ({ cause }) => <Text>{t(failureOf(cause))}</Text>,
  });
}

function DriveStatus() {
  const t = useWords();
  const result = useAtomValue(exportToDriveAtom);
  const connected = useAtomValue(connectedDriveAtom);
  const drive = useAtomValue(driveFolderAtom)?.drive ?? connected;
  if (result.waiting) return <ExportingStatus />;
  return AsyncResult.match(result, {
    onInitial: () => null,
    onSuccess: ({ value }) =>
      value && (
        <ExportedText
          exported={value}
          one={value.isWaiting ? "export.keptDrive" : "export.savedDrive"}
          many={
            value.isWaiting ? "export.keptDriveMany" : "export.savedDriveMany"
          }
        />
      ),
    onFailure: ({ cause }) =>
      drive && Predicate.isTagged(Cause.squash(cause), "Denied") ? (
        <>
          <Text>{t(drive.says.signedOut)}</Text>
          {drive.isRenewed && <ConnectAgain drive={drive} />}
        </>
      ) : (
        <Text>{t(failureOf(cause))}</Text>
      ),
  });
}
