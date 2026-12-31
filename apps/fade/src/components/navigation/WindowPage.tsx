import type { ReactNode } from "react";
import { Card } from "@astryxdesign/core/Card";
import { StudioFrame } from "@shikanime-studio/design";
import { Navbar } from "./Navbar";
import { TabBar } from "./TabBar";

/**
 * A page that is mostly seen in a window of its own, which closes when all went
 * well. The rest of Fade is around it, for a browser that keeps it open.
 */
export function WindowPage({ children }: { readonly children: ReactNode }) {
  return (
    <StudioFrame header={<Navbar search="" />} tabs={<TabBar />}>
      <div className="studio-shell studio-shell--narrow flex flex-col py-10 sm:py-20">
        <Card padding={6}>
          <div className="flex flex-col items-center gap-4 text-center">
            {children}
          </div>
        </Card>
      </div>
    </StudioFrame>
  );
}
