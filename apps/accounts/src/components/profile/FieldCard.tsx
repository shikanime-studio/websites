import type { ReactNode } from "react";
import { Card } from "@astryxdesign/core/Card";
import { Text } from "@astryxdesign/core/Text";

/** One thing of the profile: what it is, what it is for, and its field. */
export function FieldCard({
  title,
  hint,
  children,
}: {
  title: string;
  hint: string;
  children: ReactNode;
}) {
  return (
    <Card padding={5}>
      <div className="flex flex-col gap-5">
        <div className="flex flex-col gap-1">
          <Text weight="semibold">{title}</Text>
          <Text size="sm" color="secondary">
            {hint}
          </Text>
        </div>
        {children}
      </div>
    </Card>
  );
}
