import { useAtom } from "@effect/atom-react";
import { StudioIconButton } from "@shikanime-studio/design";
import { X } from "lucide-react";
import { useWords } from "../../i18n/messages";
import { isAskOpenAtom } from "../../lib/ask/ask-atoms";
import { Asking } from "./Asking";

/** Asking for an edit on a phone, under the photo. */
export function AskBar() {
  const t = useWords();
  const [isOpen, setIsOpen] = useAtom(isAskOpenAtom);
  if (!isOpen) return null;
  return (
    <section
      aria-label={t("ask")}
      className="bg-surface border-border flex shrink-0 items-start gap-2 border-t px-3 py-2"
    >
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <Asking />
      </div>
      <StudioIconButton
        icon={<X aria-hidden className="h-4.5 w-4.5" />}
        label={t("ask.close")}
        onClick={() => setIsOpen(false)}
        size="sm"
        variant="ghost"
      />
    </section>
  );
}
