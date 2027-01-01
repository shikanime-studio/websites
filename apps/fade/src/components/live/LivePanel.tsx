import type { LiveShown } from "../../lib/live/live-shown";
import type { PanelProps } from "../../lib/workspace/panel-atoms";
import { Button } from "@astryxdesign/core/Button";
import { Text } from "@astryxdesign/core/Text";
import { useAtomMount, useAtomSet, useAtomValue } from "@effect/atom-react";
import { Capability } from "@shikanime-studio/modules";
import { Link } from "@tanstack/react-router";
import { useWords } from "../../i18n/messages";
import { answerLiveAtom, useLiveAtom } from "../../lib/live/live-acts";
import { liveModulesAtom, liveSwitch } from "../../lib/live/live-modules";
import { liveRunAtom } from "../../lib/live/live-run";
import { callerAtom, liveShownAtom } from "../../lib/live/live-shown";
import { LiveBlock } from "./LiveBlock";
import { LiveQuestion } from "./LiveQuestion";
import { LiveTools } from "./LiveTools";

/** What a module shows, which runs from the first time that this is there. */
export function LivePanel({ id: panel }: Pick<PanelProps, "id">) {
  const t = useWords();
  const live = useAtomValue(liveModulesAtom).find(
    ({ declaration }) => liveSwitch(declaration.id) === panel,
  );
  if (!live) return null;
  const { id, label } = live.declaration;
  return (
    <div className="flex flex-col gap-3 p-3">
      <Shown key={id} id={id} name={label} />
      <LiveTools live={live} />
      <Link
        className="text-secondary text-xs underline"
        params={{ module: panel }}
        search
        to="/modules/$module"
      >
        {t("live.may")}
      </Link>
    </div>
  );
}

function Shown({ id, name }: { id: string; name: string }) {
  useAtomMount(liveRunAtom(id));
  const shown = useAtomValue(liveShownAtom(id));
  // An assistant that waits for the answer has the question beside it.
  const caller = useAtomValue(callerAtom(id));
  const answer = useAtomSet(answerLiveAtom(id));
  const use = useAtomSet(useLiveAtom(id));
  const { panel, answers, asked, state } = shown;
  return (
    <>
      {asked && !caller && (
        <LiveQuestion
          key={Capability.keyOf(asked.question.capability)}
          name={name}
          onAnswer={answer}
          question={asked.question}
        />
      )}
      <State id={id} shown={shown} />
      {state._tag !== "Stopped" &&
        panel.map((block, at) => (
          <LiveBlock
            key={"id" in block ? block.id : at}
            {...{ block, answers }}
            onUse={use}
          />
        ))}
    </>
  );
}

/** Whether it starts, stopped or has a problem. */
function State({ id, shown }: { id: string; shown: LiveShown }) {
  const t = useWords();
  const again = useAtomSet(liveRunAtom(id));
  const { state, trouble, panel } = shown;
  const isStarting = state._tag === "Starting" && panel.length === 0;
  return (
    <>
      <div className="empty:hidden" role="status">
        {isStarting && <Text type="supporting">{t("live.starting")}</Text>}
        {state._tag === "Stopped" && (
          <Text type="supporting">{t(`live.${state.reason}`)}</Text>
        )}
        {state._tag !== "Stopped" && trouble !== null && (
          <Text type="supporting">
            {t("live.trouble", { message: trouble })}
          </Text>
        )}
      </div>
      {state._tag === "Stopped" && (
        <div>
          <Button
            label={t("live.again")}
            onClick={() => again(undefined)}
            size="sm"
            variant="secondary"
          />
        </div>
      )}
    </>
  );
}
