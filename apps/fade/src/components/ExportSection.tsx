import type { ExportFormat } from "@shikanime-studio/images";
import { Button } from "@astryxdesign/core/Button";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@astryxdesign/core/SegmentedControl";
import { Selector } from "@astryxdesign/core/Selector";
import { Text } from "@astryxdesign/core/Text";
import { useAtom, useAtomValue } from "@effect/atom-react";
import { fitSize } from "@shikanime-studio/images";
import { Cause } from "effect";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { editedSizeAtom } from "../lib/crop-atoms";
import {
  connectedDriveAtom,
  driveFolderAtom,
  exportToDriveAtom,
  isDriveConnectedAtom,
} from "../lib/drive-atoms";
import { Drives } from "../lib/drives";
import { exportAtom, exportOptionsAtom } from "../lib/export-atoms";
import { ConnectGoogle } from "./ConnectGoogle";
import { Slider } from "./Slider";

const Formats: Readonly<Record<ExportFormat, string>> = {
  "image/jpeg": "JPEG",
  "image/webp": "WebP",
  "image/png": "PNG",
};

const FullSize = "full";
const Sizes = [
  { value: FullSize, label: "Full size" },
  { value: "4096", label: "4096 pixels" },
  { value: "2048", label: "2048 pixels" },
  { value: "1080", label: "1080 pixels" },
];

/** The photo with its edits, as a file of its own. */
export function ExportSection() {
  const [options, setOptions] = useAtom(exportOptionsAtom);
  const [result, run] = useAtom(exportAtom);
  const isDriveConnected = useAtomValue(isDriveConnectedAtom);
  const [sent, send] = useAtom(exportToDriveAtom);
  const size = useAtomValue(editedSizeAtom);
  const { type, quality, longEdge } = options;
  const final = size && fitSize(size.width, size.height, longEdge ?? Infinity);

  return (
    <div className="flex flex-col gap-5">
      <SegmentedControl
        label="Format"
        value={type}
        onChange={(value) =>
          setOptions({ ...options, type: value as ExportFormat })
        }
      >
        {Object.entries(Formats).map(([value, label]) => (
          <SegmentedControlItem key={value} value={value} label={label} />
        ))}
      </SegmentedControl>
      {type !== "image/png" && (
        <Slider
          label="Quality"
          min={0.1}
          max={1}
          step={0.01}
          value={quality}
          onChange={(value) => setOptions({ ...options, quality: value })}
        />
      )}
      <Selector
        label="Longest side"
        options={Sizes}
        value={longEdge ? String(longEdge) : FullSize}
        onChange={(value) =>
          setOptions({
            ...{ type, quality },
            ...(value && value !== FullSize && { longEdge: Number(value) }),
          })
        }
      />
      {final && (
        <Text type="label">{`${final.width} × ${final.height} pixels`}</Text>
      )}
      <Button
        variant="primary"
        label="Export photo"
        isLoading={result.waiting}
        isDisabled={!final}
        onClick={() => run(options)}
      />
      {isDriveConnected && (
        <Button
          variant="secondary"
          label="Save to drive"
          isLoading={sent.waiting}
          isDisabled={!final}
          onClick={() => send(options)}
        />
      )}
      <div role="status" aria-label="Export result">
        <ExportStatus />
      </div>
      {isDriveConnected && (
        <div role="status" aria-label="Drive result">
          <DriveStatus />
        </div>
      )}
    </div>
  );
}

/** What to tell someone when there is no file, by what went wrong. */
const Failures: Readonly<Record<string, string>> = {
  OutOfGpuMemory:
    "This size does not fit in the memory of your GPU. Try a smaller one.",
  ExportFailed: "The file could not be written.",
  Full: "There is no room left in the drive.",
  Unavailable: "The drive did not answer. Try again.",
};

const tagOf = (cause: Cause.Cause<unknown>) =>
  (Cause.squash(cause) as { readonly _tag?: string })._tag ?? "";

const failureText = (cause: Cause.Cause<unknown>) => {
  return Failures[tagOf(cause)] ?? "The photo could not be exported.";
};

function ExportStatus() {
  const result = useAtomValue(exportAtom);
  if (result.waiting) return null;
  return AsyncResult.match(result, {
    onInitial: () => null,
    onSuccess: ({ value }) => value && <Text>{`Saved as ${value}`}</Text>,
    onFailure: ({ cause }) => <Text>{failureText(cause)}</Text>,
  });
}

function DriveStatus() {
  const result = useAtomValue(exportToDriveAtom);
  const connected = useAtomValue(connectedDriveAtom);
  const kind = useAtomValue(driveFolderAtom)?.kind ?? connected ?? "studio";
  if (result.waiting) return null;
  return AsyncResult.match(result, {
    onInitial: () => null,
    onSuccess: ({ value }) =>
      value && <Text>{`Saved in the drive as ${value}, under Exports`}</Text>,
    onFailure: ({ cause }) =>
      tagOf(cause) === "Denied" ? (
        <>
          <Text>{Drives[kind].signedOut}</Text>
          {kind === "google" && <ConnectGoogle />}
        </>
      ) : (
        <Text>{failureText(cause)}</Text>
      ),
  });
}
