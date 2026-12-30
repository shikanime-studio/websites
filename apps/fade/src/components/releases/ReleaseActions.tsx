import type { Release } from "../../lib/releases/releases";
import { Button } from "@astryxdesign/core/Button";
import { useToast } from "@astryxdesign/core/Toast";
import { useAtom, useAtomValue } from "@effect/atom-react";
import { Cause, Exit } from "effect";
import { useReleaseWords } from "../../hooks/releases/useReleaseWords";
import { useWhy } from "../../hooks/useWhy";
import { useWords } from "../../i18n/messages";
import {
  exportReleaseAtom,
  releasableAtom,
  takeBackAtom,
} from "../../lib/releases/release-atoms";
import { ExportingStatus } from "../export/ExportingStatus";
import { SendLink } from "../export/SendLink";

/** Exports or sends a release again, and brings back its edits. */
export function ReleaseActions({ release }: { release: Release }) {
  const t = useWords();
  const why = useWhy();
  const words = useReleaseWords();
  const [exporting, exportAgain] = useAtom(exportReleaseAtom, {
    mode: "promiseExit",
  });
  const [taking, takeBack] = useAtom(takeBackAtom, { mode: "promiseExit" });
  const toast = useToast();
  const files = useAtomValue(releasableAtom);
  const isGone = !release.photos.some(({ id }) => files.has(id));
  const isBusy = exporting.waiting || taking.waiting;

  const onExport = async () => {
    const exit = await exportAgain(release);
    if (Exit.isSuccess(exit)) {
      const { saved, failed } = exit.value ?? { saved: [], failed: 0 };
      if (saved.length > 0) {
        toast({ body: t("export.saved", { count: saved.length }) });
      }
      if (failed > 0) {
        toast({ body: t("export.notSaved", { count: failed }), type: "error" });
      }
    } else if (!Cause.hasInterruptsOnly(exit.cause)) {
      toast({ body: why(exit.cause), type: "error" });
    }
  };
  const onTakeBack = async () => {
    const exit = await takeBack(release);
    if (Exit.isSuccess(exit)) {
      const name = words.title(release);
      toast({ body: t("release.takenBack", { count: exit.value, name }) });
    } else if (!Cause.hasInterruptsOnly(exit.cause)) {
      toast({
        body: why(exit.cause, t("release.takeBackFailed")),
        type: "error",
      });
    }
  };

  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      <ExportingStatus />
      <Button
        isDisabled={isGone || isBusy}
        isLoading={taking.waiting}
        label={t("release.takeBack")}
        onClick={() => void onTakeBack()}
        variant="secondary"
      />
      <SendLink isReady={!isGone && !isBusy} release={release} />
      <Button
        isDisabled={isGone || isBusy}
        isLoading={exporting.waiting}
        label={t("release.exportAgain")}
        onClick={() => void onExport()}
        variant="primary"
      />
    </div>
  );
}
