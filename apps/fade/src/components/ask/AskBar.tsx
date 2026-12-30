import { Link } from "@astryxdesign/core/Link";
import { useAtom, useAtomValue } from "@effect/atom-react";
import { StudioIconButton } from "@shikanime-studio/design";
import { useLanguage } from "@shikanime-studio/design/i18n";
import { sectionAddress } from "@shikanime-studio/design/settings";
import { OwnKey } from "@shikanime-studio/harness";
import { X } from "lucide-react";
import { useWorkspaceSearch } from "../../hooks/workspace/useWorkspace";
import { useWords } from "../../i18n/messages";
import { isAskOpenAtom } from "../../lib/ask/ask-atoms";
import { answererAtom } from "../../lib/ask/ask-model";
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
  const t = useWords();
  const answerer = useAtomValue(answererAtom(useLanguage()));
  switch (answerer._tag) {
    case "Waiting":
      return <AskField whyNot="" />;
    case "BuiltIn":
      return <AskField about={t("ask.about")} />;
    case "OwnKey": {
      const { company, models } = OwnKey.providers[answerer.own.provider];
      const model = models.find(({ id }) => id === answerer.own.model);
      return (
        <AskField
          about={t("ask.aboutKey", {
            model: model?.name ?? answerer.own.model,
            company,
          })}
        />
      );
    }
    case "None":
      return (
        <>
          {answerer.canGet ? (
            <GetModel />
          ) : (
            <AskField whyNot={t("ask.missing")} />
          )}
          <OrKey />
        </>
      );
  }
}

/** The way to a model where the browser brings none. */
function OrKey() {
  const t = useWords();
  const search = useWorkspaceSearch();
  return (
    <Link href={sectionAddress("/settings", search, "ask")} type="supporting">
      {t("ask.useKey")}
    </Link>
  );
}
