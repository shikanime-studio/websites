import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Card } from "@astryxdesign/core/Card";
import { Text } from "@astryxdesign/core/Text";
import * as stylex from "@stylexjs/stylex";

const styles = stylex.create({
  clip: { overflow: "hidden" },
});

interface SecurityCardProps {
  icon: LucideIcon;
  title: string;
  hint: string;
  /** What can be done about all of it. */
  action?: ReactNode;
  children: ReactNode;
}

/** One side of who gets into an account, and how. */
export function SecurityCard({
  icon: Icon,
  title,
  hint,
  action,
  children,
}: SecurityCardProps) {
  return (
    <Card padding={0} xstyle={styles.clip}>
      <div className="flex items-start gap-4 px-5 py-5">
        <span className="border-border text-primary border mt-0.5 flex size-10 shrink-0 items-center justify-center">
          <Icon size={18} aria-hidden />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-col gap-1">
              <Text weight="semibold">{title}</Text>
              <Text size="sm" color="secondary">
                {hint}
              </Text>
            </div>
            {action}
          </div>
          {children}
        </div>
      </div>
    </Card>
  );
}
