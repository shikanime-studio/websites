import type { Viewer, ViewerProps } from "../../lib/photos/viewer-atoms";
import { Button } from "@astryxdesign/core/Button";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { NoPreview } from "@shikanime-studio/preview";
import { useWords } from "../../i18n/messages";
import {
  ownViewersAtom,
  switchOf,
  viewerOf,
} from "../../lib/photos/viewer-atoms";
import { viewersAtom } from "../../lib/plugins/plugin-atoms";
import { switchPluginAtom } from "../../lib/plugins/switch-atoms";

/** A file of any kind, by the first viewer that takes it. */
export function FileViewer({ fileItem }: ViewerProps) {
  const viewer = viewerOf(useAtomValue(viewersAtom), fileItem);
  const off = viewerOf(useAtomValue(ownViewersAtom), fileItem);
  if (viewer) return <viewer.Show fileItem={fileItem} />;
  if (off) return <ViewerOff viewer={off} />;
  return <NoPreview type={fileItem.mimeType} />;
}

function ViewerOff({ viewer }: { viewer: Viewer }) {
  const t = useWords();
  const switchPlugin = useAtomSet(switchPluginAtom);
  const { icon: Icon } = viewer;
  return (
    <EmptyState
      title={t("viewer.off", { viewer: t(viewer.title) })}
      icon={<Icon className="h-16 w-16 opacity-30" />}
      actions={
        <Button
          label={t("plugins.switchOn")}
          onClick={() => switchPlugin({ id: switchOf(viewer), isOn: true })}
          variant="primary"
        />
      }
    />
  );
}
