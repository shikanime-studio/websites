import type { Panel } from "../workspace/panel-atoms";
import type { LiveModule } from "./live-modules";
import { Blocks } from "lucide-react";
import { lazy } from "react";
import { SideWidth } from "../workspace/panels";
import { idOf, liveSwitch } from "./live-modules";

/** The panels of modules that people added. */

/** Only who has such a module loads what draws them. */
const LivePanel = lazy(async () => ({
  default: (await import("../../components/live/LivePanel")).LivePanel,
}));

const panels = new WeakMap<LiveModule, Panel>();

/** The same one every time, so that it only starts again when it changed. */
export function livePanel(live: LiveModule): Panel {
  const known = panels.get(live);
  if (known) return known;
  const panel: Panel = {
    id: liveSwitch(idOf(live)),
    title: { own: live.declaration.label },
    icon: Blocks,
    side: "left",
    places: ["edit"],
    order: 6,
    stretch: 30,
    width: SideWidth.left,
    height: 320,
    startsIn: "any",
    Show: LivePanel,
  };
  panels.set(live, panel);
  return panel;
}
