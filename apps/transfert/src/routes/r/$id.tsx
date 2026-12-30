import { Text } from "@astryxdesign/core/Text";
import { useAtomValue } from "@effect/atom-react";
import { createFileRoute } from "@tanstack/react-router";
import { getOrElse, isFailure, isInitial } from "effect/reactivity/AsyncResult";
import { Panel } from "../../components/pages/Panel";
import { AnswerForm } from "../../components/requests/AnswerForm";
import { useWords } from "../../i18n/messages";
import { askedForAtom } from "../../lib/requests/requests-atoms";

export const Route = createFileRoute("/r/$id")({
  component: AnswerPage,
});

/** Where anyone sends files to who asked for them. */
function AnswerPage() {
  const { id } = Route.useParams();
  const t = useWords();
  const read = useAtomValue(askedForAtom(id));
  const label = t("answer.label");
  const asked = getOrElse(read, () => null);
  if (asked) {
    return (
      <Panel label={label} title={asked.title}>
        <AnswerForm asked={asked} />
      </Panel>
    );
  }
  if (isInitial(read)) return <Panel label={label} title={null} />;
  return isFailure(read) ? (
    <Panel label={label} title={t("receive.unknown")}>
      <Text color="secondary">{t("receive.noAnswer")}</Text>
    </Panel>
  ) : (
    <Panel label={label} title={t("answer.goneTitle")}>
      <Text color="secondary">{t("answer.gone")}</Text>
    </Panel>
  );
}
