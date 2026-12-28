import type { ReactNode } from "react";
import { Card } from "@astryxdesign/core/Card";
import * as stylex from "@stylexjs/stylex";

const styles = stylex.create({
  clip: { overflow: "hidden" },
});

/** One side of the account, under its name. */
export function OverviewSection({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="studio-label">{title}</h2>
      <Card padding={0} xstyle={styles.clip}>
        {children}
      </Card>
    </section>
  );
}
