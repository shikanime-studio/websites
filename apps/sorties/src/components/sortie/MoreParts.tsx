import type { SortiePart } from "../../lib/sortie/sortie-part";
import { Collapsible } from "@astryxdesign/core/Collapsible";
import { useState } from "react";
import { useHash } from "../../hooks/useHash";
import { useWords } from "../../i18n/messages";
import { MORE_HASH } from "../../lib/sortie/sharing";

/**
 * What there is to a sortie that nobody needs yet. It says what is in it, so
 * that nothing has to be looked for, and stays closed until it is asked for.
 */
export function MoreParts({ of }: { of: readonly SortiePart[] }) {
  const t = useWords();
  const isAsked = useHash() === MORE_HASH;
  const [isOpen, setIsOpen] = useState<boolean>();
  // Nothing in it starts, such as a map, before someone looks at it.
  const [wasOpen, setWasOpen] = useState(false);
  const isShown = isOpen ?? isAsked;
  if (of.length === 0) return null;
  return (
    <div className="border-border border-t py-3">
      <Collapsible
        isOpen={isShown}
        onOpenChange={(next) => {
          setIsOpen(next);
          setWasOpen(true);
        }}
        trigger={
          <span className="flex flex-col gap-1 text-left">
            <span className="studio-label text-primary">
              {t("detail.more")}
            </span>
            <span className="text-secondary text-sm font-normal">
              {of.map(({ label }) => label).join(" · ")}
            </span>
          </span>
        }
      >
        <div className="flex flex-col gap-6 pt-4">
          {isShown || wasOpen
            ? of.map(({ label, content }) => <div key={label}>{content}</div>)
            : null}
        </div>
      </Collapsible>
    </div>
  );
}
