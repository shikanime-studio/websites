import { Button } from "@astryxdesign/core/Button";
import { IconButton } from "@astryxdesign/core/IconButton";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { Minus, Plus } from "lucide-react";
import { useIsPhone } from "../../hooks/useIsPhone";
import { useKeymap } from "../../hooks/useKeymap";
import { useWords } from "../../i18n/messages";
import {
  closeUpAtom,
  shownScaleAtom,
  zoomActionAtom,
} from "../../lib/photos/zoom-atoms";
import { workspaceAtom } from "../../lib/workspace/workspace-atoms";

/** How large the photo is shown, and buttons to change that. */
export function ZoomControls() {
  const t = useWords();
  const zoom = useAtomSet(zoomActionAtom);
  const scale = useAtomValue(shownScaleAtom);
  const isClose = useAtomValue(closeUpAtom) !== null;
  // There, two fingers do what these buttons do.
  const isPhone = useIsPhone();
  const closer = () => zoom({ _tag: "in" });
  const further = () => zoom({ _tag: "out" });
  const toggle = () => zoom({ _tag: "toggle" });
  useKeymap("zoomIn", closer);
  useKeymap("zoomOut", further);
  useKeymap("toggleZoom", toggle);
  const hasTool = useAtomValue(workspaceAtom) !== undefined;
  if (scale === null || (isPhone && hasTool && !isClose)) return null;

  return (
    <div
      role="group"
      aria-label={t("zoom")}
      className="bg-surface border-border absolute border bottom-2 left-1/2 flex -translate-x-1/2 items-center gap-1 p-1"
    >
      {!isPhone && (
        <IconButton
          icon={<Minus className="h-4 w-4" />}
          label={t("zoom.out")}
          size="sm"
          variant="ghost"
          isDisabled={!isClose}
          onClick={further}
        />
      )}
      <span
        className="w-12 text-center font-mono text-xs tabular-nums"
        role="status"
        aria-label={t("zoom.level")}
      >
        {Math.round(scale * 100)}%
      </span>
      {!isPhone && (
        <IconButton
          icon={<Plus className="h-4 w-4" />}
          label={t("zoom.in")}
          size="sm"
          variant="ghost"
          onClick={closer}
        />
      )}
      <Button
        label={t(isClose ? "zoom.fit" : "zoom.full")}
        size="sm"
        variant="ghost"
        onClick={toggle}
      />
    </div>
  );
}
