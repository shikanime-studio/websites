import type { Panel } from "../lib/settings";
import type { Workspace } from "../lib/workspaces";
import { ToggleButton } from "@astryxdesign/core/ToggleButton";
import { usePanels } from "../hooks/usePanels";
import { hasSteps } from "../lib/workspaces";
import { Filmstrip } from "./Filmstrip";

const Labels: ReadonlyArray<readonly [Panel, string]> = [
  ["versions", "Versions"],
  ["steps", "Steps"],
  ["scopes", "Scopes"],
  ["photos", "Photos"],
  ["tools", "Tools"],
];

/** At the foot of a wide window: the photos, and what to show around one. */
export function PanelBar({ workspace }: { workspace: Workspace }) {
  const { shown, show } = usePanels();
  return (
    <div className="bg-surface border-border flex shrink-0 items-center justify-end border-t">
      {shown.photos && <Filmstrip />}
      <div
        role="group"
        aria-label="Panels"
        className="flex shrink-0 flex-wrap justify-end gap-1 px-4 py-1 max-lg:max-w-52"
      >
        {Labels.map(([panel, label]) => (
          <ToggleButton
            key={panel}
            label={label}
            size="sm"
            isPressed={shown[panel]}
            isDisabled={panel === "steps" && !hasSteps(workspace)}
            onPressedChange={(isShown) => show(panel, isShown)}
          />
        ))}
      </div>
    </div>
  );
}
