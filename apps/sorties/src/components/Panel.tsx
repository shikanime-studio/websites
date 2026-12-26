import type { ReactNode } from "react";
import { Card } from "@astryxdesign/core/Card";

/** A part of a page: a label, what it is set to, and what is in it. */
export function Panel({
  label,
  aside,
  children,
}: {
  label: string;
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Card padding={6}>
      <section aria-label={label} className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="studio-label">{label}</h2>
          {aside}
        </div>
        {children}
      </section>
    </Card>
  );
}
