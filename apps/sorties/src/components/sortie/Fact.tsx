import type { ReactNode } from "react";

/** One line of what is known, in a `dl` of the class `studio-readout`. */
export const Fact = ({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) => (
  <div>
    <dt>{label}</dt>
    <dd>{children}</dd>
  </div>
);
