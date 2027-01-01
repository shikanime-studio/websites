import type { Now, Subject } from "../../lib/making/drafts";
import type { Answering } from "../ask/WithModel";
import { Text } from "@astryxdesign/core/Text";
import { useMaking } from "../../hooks/making/useMaking";
import { useWords } from "../../i18n/messages";
import { lastDraft } from "../../lib/making/drafts";
import { AskForm } from "../ask/AskForm";
import { WithModel } from "../ask/WithModel";
import { DraftBox } from "./DraftBox";

interface ChangeEffectProps {
  /** The id of the module whose page this is on. */
  module: string;
  subject: Subject;
  /** The end of a link to a page that leads back here. */
  search: string;
}

/** Where to say what an effect should do differently, and what came of that. */
export function ChangeEffect({ module, subject, search }: ChangeEffectProps) {
  const t = useWords();
  const { making, ask, stop, undo, keep } = useMaking(module, subject);
  const draft = lastDraft(making);
  const isWorking = making.now._tag === "Working";
  return (
    <section
      aria-label={t("making")}
      className="border-border flex flex-col gap-2 border p-3"
    >
      <h2 className="studio-label m-0">{t("making")}</h2>
      {draft && (
        <DraftBox
          draft={draft}
          isBusy={isWorking}
          onKeep={() => keep(draft)}
          onUndo={undo}
        />
      )}
      <WithModel search={search} sent="making.aboutKey">
        {(answering) => (
          <>
            <AskForm
              canAsk={answering.whyNot === undefined}
              example={t("making.example")}
              isRemote={answering.isRemote}
              isWorking={isWorking}
              label={t("making.field")}
              onAsk={ask}
              onStop={stop}
            />
            <State answering={answering} now={making.now} />
            {answering.otherModel}
          </>
        )}
      </WithModel>
    </section>
  );
}

function State({ now, answering }: { now: Now; answering: Answering }) {
  const t = useWords();
  const { about, whyNot } = answering;
  const words = (): string | undefined => {
    if (now._tag === "Working") return t("making.working");
    if (now._tag === "Resting") return whyNot ?? about;
    const { ending, said } = now;
    if (ending === "cutShort") return t("making.cutShort");
    if (ending !== "done") return t(`ask.ended.${ending}`);
    // What it says of itself may be wrong, so what it did is said by Fade.
    return `${t("making.nothing")} ${said}`.trim();
  };
  return (
    <div aria-label={t("ask.result")} role="status">
      <Text type="supporting">{words()}</Text>
    </div>
  );
}
