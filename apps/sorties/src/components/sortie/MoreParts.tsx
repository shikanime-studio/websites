import type { SortiePart } from "./PagePart";
import { Collapsible } from "@astryxdesign/core/Collapsible";
import { useState, useSyncExternalStore } from "react";
import { useWords } from "../../i18n/messages";
import { MORE_HASH } from "../../lib/sortie/sharing";

const never = () => () => {};

/**
 * What there is to a sortie that nobody needs yet. It says what is in it, so
 * that nothing has to be looked for, and stays closed until it is asked for.
 */
export function MoreParts({ of }: { of: readonly SortiePart[] }) {
  const t = useWords();
  const isAsked = useSyncExternalStore(
    never,
    () => window.location.hash === MORE_HASH,
    () => false,
  );
  const [isOpen, setIsOpen] = useState<boolean>();
  const parts = of.filter(({ spot }) => spot === "more");
  if (parts.length === 0) return null;
  return (
    <div className="border-border border-t py-3">
      <Collapsible
        isOpen={isOpen ?? isAsked}
        onOpenChange={setIsOpen}
        trigger={
          <span className="flex flex-col gap-1 text-left">
            <span className="studio-label text-primary">
              {t("detail.more")}
            </span>
            <span className="text-secondary text-sm font-normal">
              {parts.map(({ label }) => label).join(" · ")}
            </span>
          </span>
        }
      >
        <div className="flex flex-col gap-6 pt-4">
          {parts.map(({ label, content }) => (
            <div key={label}>{content}</div>
          ))}
        </div>
      </Collapsible>
    </div>
  );
}
