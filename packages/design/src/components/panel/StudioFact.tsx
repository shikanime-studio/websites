import type { ReactNode } from "react";
import type { StudioLightState } from "../state/StudioLight";
import { StudioLight } from "../state/StudioLight";

export type StudioFactProps = { children: ReactNode } & (
  | {
      /** What is told: "When", "Where". */
      label: string;
    }
  | {
      /** Whom or what it is told of, in its own letters, cut when it is long. */
      name: string;
      /** Whether a light stands before the name, and which. */
      light?: StudioLightState;
    }
);

/** One line of `StudioFacts`: what it is on the left, what is known right. */
export const StudioFact = ({ children, ...what }: StudioFactProps) => (
  <div>
    {"label" in what ? (
      <dt>{what.label}</dt>
    ) : (
      <dt className="studio-readout__name">
        {what.light ? <StudioLight state={what.light} /> : null}
        <span>{what.name}</span>
      </dt>
    )}
    <dd>{children}</dd>
  </div>
);
