import type { ReactNode } from "react";
import { Card } from "@astryxdesign/core/Card";

/** One card in the middle of the page. */
export function ConsentShell({
  children,
  after,
}: {
  children: ReactNode;
  /** What stands under the card. */
  after?: ReactNode;
}) {
  return (
    <div className="studio-shell studio-shell--narrow flex flex-col py-20 sm:py-24">
      <Card padding={6}>
        <div className="flex flex-col items-center gap-5 text-center">
          {children}
        </div>
      </Card>
      {after}
    </div>
  );
}
