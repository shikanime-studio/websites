import type { TanStackDevtoolsReactInit } from "@tanstack/react-devtools";
import { TanStackDevtools } from "@tanstack/react-devtools";
import { HotkeysDevtoolsPanel } from "@tanstack/react-hotkeys-devtools";
import { TanStackRouterDevtoolsPanel } from "@tanstack/react-router-devtools";

const PANELS: NonNullable<TanStackDevtoolsReactInit["plugins"]> = [
  {
    id: "router",
    name: "Router",
    render: <TanStackRouterDevtoolsPanel />,
    defaultOpen: true,
  },
  { id: "hotkeys", name: "Shortcuts", render: <HotkeysDevtoolsPanel /> },
];

const CONFIG = {
  // In a browser test the button would lie over the page.
  hideInAutomation: true,
  // Above the tabs of a phone. It can be dragged elsewhere, and stays there.
  triggerCoords: { x: 100, y: 85 },
};

/** One button on the page, with a panel for each library that has one. */
export function Panels() {
  return <TanStackDevtools config={CONFIG} plugins={PANELS} />;
}
