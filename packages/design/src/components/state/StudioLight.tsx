/** `on` is orange, `off` is grey, and `running` blinks as it starts. */
export type StudioLightState = "off" | "on" | "running";

const lights: Record<StudioLightState, string> = {
  off: "studio-led studio-led--off",
  on: "studio-led",
  running: "studio-led studio-led--pulse",
};

/**
 * A light on the panel. It says nothing to who can't see it, so words beside
 * it always say the same: `StudioStatus` has both.
 */
export const StudioLight = ({ state = "on" }: { state?: StudioLightState }) => (
  <span aria-hidden="true" className={lights[state]} />
);
