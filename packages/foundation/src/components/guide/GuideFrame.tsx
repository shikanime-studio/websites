import type { ReactNode } from "react";
import { PageShell } from "@shikanime-studio/design";
import { useNavigate } from "@tanstack/react-router";
import { GuideBar } from "./GuideBar";
import { GuideList } from "./GuideList";

/**
 * What is around every page of the guide: the way to all the others. It is
 * beside the text where there is room, and else behind a key above it.
 */
export function GuideFrame({
  path,
  children,
}: {
  /** The page that is open. */
  path: string;
  children: ReactNode;
}) {
  const navigate = useNavigate();
  const open = (href: string) => void navigate({ href });
  return (
    <>
      <GuideBar path={path} onOpen={open} />
      <PageShell>
        <div className="studio-guide">
          <div className="studio-guide__side">
            <GuideList path={path} onOpen={open} />
          </div>
          <div className="studio-guide__text">{children}</div>
        </div>
      </PageShell>
    </>
  );
}
