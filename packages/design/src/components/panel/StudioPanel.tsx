import type { ReactNode } from "react";
import { Card } from "@astryxdesign/core/Card";

/** A part of a page: a label, what it is set to, and what is in it. */
export function StudioPanel({
  label,
  aside,
  children,
}: {
  /** What the part is. It also names the part to who listens to the page. */
  label: string;
  /** What stands across from the label: a state, or a small key. */
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Card padding={0}>
      <section aria-label={label} className="studio-panel">
        <div className="studio-panel__head">
          <h2 className="studio-label">{label}</h2>
          {aside}
        </div>
        {children}
      </section>
    </Card>
  );
}
