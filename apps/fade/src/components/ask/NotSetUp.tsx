import type { ReactNode } from "react";
import { StudioOff } from "@shikanime-studio/design";
import { sectionAddress } from "@shikanime-studio/design/settings";
import { useWords } from "../../i18n/messages";

interface NotSetUpProps {
  /** What can't be used yet, as a sentence. */
  what: string;
  /** What it takes, and what that costs. */
  help: string;
  /** The end of a link to a page that leads back here. */
  search: string;
  children: ReactNode;
}

/**
 * A tool that needs a model, while there is none: greyed, with one way to the
 * settings where all such tools are set up. The warning sign of the header says
 * nothing of it, as nothing is broken.
 */
export function NotSetUp({ what, help, search, children }: NotSetUpProps) {
  const t = useWords();
  const href = sectionAddress("/settings", search, "ai");
  return (
    <div>
      <StudioOff
        reason={{
          ...{ label: t("ask.notSetUp"), what, help },
          link: { href, label: t("ask.setUp") },
        }}
      >
        {children}
      </StudioOff>
    </div>
  );
}
