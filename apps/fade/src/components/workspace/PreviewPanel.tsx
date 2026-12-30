import type { PanelProps } from "../../lib/workspace/panel-atoms";
import { useAtomValue } from "@effect/atom-react";
import { placesAtom } from "../../lib/plugins/plugin-atoms";
import { OnePhoto } from "./OnePhoto";

/** What the place is about: the chosen photo, unless it says otherwise. */
export function PreviewPanel({ place }: PanelProps) {
  const places = useAtomValue(placesAtom);
  const { Middle = OnePhoto } = places.find(({ id }) => id === place) ?? {};
  return (
    <div className="flex h-full min-h-0 flex-col">
      <Middle />
    </div>
  );
}
