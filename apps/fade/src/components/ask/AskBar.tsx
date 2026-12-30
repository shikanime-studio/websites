import { useAtom, useAtomValue } from "@effect/atom-react";
import { StudioIconButton } from "@shikanime-studio/design";
import { useLanguage } from "@shikanime-studio/design/i18n";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { X } from "lucide-react";
import { useWords } from "../../i18n/messages";
import { isAskOpenAtom } from "../../lib/ask/ask-atoms";
import { modelStateAtom } from "../../lib/ask/ask-model";
import { AskField } from "./AskField";
import { GetModel } from "./GetModel";

/** Under the photo: where to say what to do with it, and what came of that. */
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

function Asking() {
  const language = useLanguage();
  const result = useAtomValue(modelStateAtom(language));
  const state = AsyncResult.getOrElse(result, () => null);
  switch (state) {
    case null:
      return <AskField whyNot="" />;
    case "unavailable":
      return <Missing />;
    case "available":
      return <AskField />;
    default:
      return <GetModel />;
  }
}

function Missing() {
  const t = useWords();
  return <AskField whyNot={t("ask.missing")} />;
}
