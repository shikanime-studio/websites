import type { ExportFormat } from "@shikanime-studio/images";
import {
  Button,
  Dialog,
  DialogHeader,
  Layout,
  LayoutContent,
  LayoutFooter,
  SegmentedControl,
  SegmentedControlItem,
  Selector,
  Text,
} from "@astryxdesign/core";
import { useAtom, useAtomValue } from "@effect/atom-react";
import { fitSize } from "@shikanime-studio/images";
import { ClientOnly } from "@tanstack/react-router";
import { Cause } from "effect";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { editedSizeAtom } from "../lib/crop-atoms";
import { exportAtom, exportOptionsAtom } from "../lib/export-atoms";
import { Slider } from "./Slider";

interface ExportModalProps {
  open: boolean;
  onClose: () => void;
}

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

export function ExportModal({ open: isOpen, onClose }: ExportModalProps) {
  const toggle = (open: boolean) => (open ? null : onClose());
  return (
    <ClientOnly fallback={null}>
      <Dialog isOpen={isOpen} onOpenChange={toggle}>
        {isOpen && <ExportForm onClose={onClose} />}
      </Dialog>
    </ClientOnly>
  );
}

function ExportForm({ onClose }: { onClose: () => void }) {
  const [options, setOptions] = useAtom(exportOptionsAtom);
  const [result, run] = useAtom(exportAtom);
  const size = useAtomValue(editedSizeAtom);
  const { type, quality, longEdge } = options;
  const final = size && fitSize(size.width, size.height, longEdge ?? Infinity);

  return (
    <Layout
      header={
        <DialogHeader
          title="Export photo"
          onOpenChange={(open) => (open ? null : onClose())}
        />
      }
      content={
        <LayoutContent>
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
              <Text type="label">
                {`${final.width} × ${final.height} pixels`}
              </Text>
            )}
            <div role="status">
              <ExportStatus />
            </div>
          </div>
        </LayoutContent>
      }
      footer={
        <LayoutFooter>
          <Button
            variant="primary"
            label="Export"
            isLoading={result.waiting}
            isDisabled={!final}
            onClick={() => run(options)}
          />
        </LayoutFooter>
      }
    />
  );
}

function ExportStatus() {
  const result = useAtomValue(exportAtom);
  if (result.waiting) return null;
  return AsyncResult.match(result, {
    onInitial: () => null,
    onSuccess: ({ value }) => value && <Text>{`Saved as ${value}`}</Text>,
    onFailure: ({ cause }) => {
      const error = Cause.squash(cause) as { readonly _tag?: string };
      return (
        <Text>
          {error._tag === "OutOfGpuMemory"
            ? "This size does not fit in the memory of your GPU. Try a smaller one."
            : error._tag === "ExportFailed"
              ? "The file could not be written."
              : "The photo could not be exported."}
        </Text>
      );
    },
  });
}
