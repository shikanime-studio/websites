import type { ReactNode } from "react";

/** What is known of a thing, line by line. Each line is a `StudioFact`. */
export const StudioFacts = ({ children }: { children: ReactNode }) => (
  <dl className="studio-readout">{children}</dl>
);
