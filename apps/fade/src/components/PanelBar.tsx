import type { LucideIcon } from "lucide-react";
import type { Panel } from "../lib/settings";
import type { Workspace } from "../lib/workspaces";
import { ToggleButton } from "@astryxdesign/core/ToggleButton";
import {
  ChartArea,
  History,
  Images,
  SlidersHorizontal,
  Workflow,
} from "lucide-react";
import { useIsWide } from "../hooks/useIsPhone";
import { usePanels } from "../hooks/usePanels";
import { hasSteps } from "../lib/workspaces";
import { Filmstrip } from "./Filmstrip";

const Panels: ReadonlyArray<readonly [Panel, string, LucideIcon]> = [
  ["versions", "Versions", History],
  ["steps", "Steps", Workflow],
  ["scopes", "Scopes", ChartArea],
  ["photos", "Photos", Images],
  ["tools", "Tools", SlidersHorizontal],
];

/** At the foot of a wide window: the photos, and what to show around one. */
export function PanelBar({ workspace }: { workspace: Workspace }) {
  const { shown, show } = usePanels();
  const isWide = useIsWide();
  return (
    <div className="bg-surface border-border flex shrink-0 items-center justify-end border-t">
      {shown.photos && <Filmstrip />}
      <div
        role="group"
        aria-label="Panels"
        className="flex shrink-0 gap-1 px-4 py-1 max-lg:px-2"
      >
        {Panels.map(([panel, label, Icon]) => (
          <ToggleButton
            key={panel}
            label={label}
            size="sm"
            icon={
              isWide ? (
                <Light isOn={shown[panel]} />
              ) : (
                <Icon className="h-4 w-4" />
              )
            }
            isIconOnly={!isWide}
            isPressed={shown[panel]}
            isDisabled={panel === "steps" && !hasSteps(workspace)}
            onPressedChange={(isShown) => show(panel, isShown)}
          />
        ))}
      </div>
    </div>
  );
}

/** Tells at a glance which panels are on. */
function Light({ isOn }: { isOn: boolean }) {
  return (
    <span
      aria-hidden
      className={`block h-1.5 w-1.5 rounded-full ${
        isOn ? "bg-accent-bg" : "bg-border"
      }`}
    />
  );
}
