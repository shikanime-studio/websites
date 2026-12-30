import type { ReactNode } from "react";
import { PageShell } from "@shikanime-studio/design";
import { Spot } from "@shikanime-studio/guide";
import { useNavigate } from "@tanstack/react-router";
import { GuideAddress } from "../../guide/guide";
import { GuideMenu } from "./GuideMenu";

/** What is around every page of the guide: the way to all the others. */
export function GuideFrame({
  path,
  children,
}: {
  /** The page that is open. */
  path: string;
  children: ReactNode;
}) {
  const navigate = useNavigate();
  return (
    <PageShell>
      <div className="bg-body mx-auto w-full max-w-3xl">
        <div className="border-border mb-6 border-b pb-2">
          <GuideMenu
            path={path}
            onOpen={(spot) =>
              void navigate({ href: Spot.toAddress(GuideAddress, spot) })
            }
          />
        </div>
        {children}
      </div>
    </PageShell>
  );
}
