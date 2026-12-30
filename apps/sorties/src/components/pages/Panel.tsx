import type { ReactNode } from "react";
import { Card } from "@astryxdesign/core/Card";
import { spacingVars } from "@astryxdesign/core/theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";

const styles = stylex.create({
  // A phone has the room for what is in it, not for what is around that.
  card: {
    padding: {
      default: spacingVars["--spacing-4"],
      "@media (min-width: 40rem)": spacingVars["--spacing-6"],
    },
  },
});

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
    <Card padding={6} xstyle={styles.card}>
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
