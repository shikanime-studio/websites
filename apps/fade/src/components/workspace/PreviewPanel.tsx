import type { PanelProps } from "../../lib/workspace/panel-atoms";
import { useAtomValue } from "@effect/atom-react";
import { useWorkspace } from "../../hooks/workspace/useWorkspace";
import { placesAtom } from "../../lib/plugins/plugin-atoms";
import { AllPhotos } from "./AllPhotos";
import { OpenedPhoto } from "./OpenedPhoto";

/** All photos or the one opened, unless the layout has something of its own. */
export function PreviewPanel({ place }: PanelProps) {
  const { middle } = useWorkspace();
  const places = useAtomValue(placesAtom);
  const Usual = middle === "all" ? AllPhotos : OpenedPhoto;
  const { Middle = Usual } = places.find(({ id }) => id === place) ?? {};
  return (
    <div className="flex h-full min-h-0 flex-col">
      <Middle />
    </div>
  );
}
