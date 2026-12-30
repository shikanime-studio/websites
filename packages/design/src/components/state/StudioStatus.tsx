import type { ReactNode } from "react";
import type { StudioLightState } from "./StudioLight";
import { StudioLight } from "./StudioLight";

/** Where a thing stands: a light, and the word for it. */
export const StudioStatus = ({
  light = "on",
  children,
}: {
  light?: StudioLightState;
  children: ReactNode;
}) => (
  <span className="studio-label studio-status">
    <StudioLight state={light} />
    {children}
  </span>
);
