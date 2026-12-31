import { Button } from "@astryxdesign/core/Button";
import { Text } from "@astryxdesign/core/Text";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { Cause } from "effect";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { Interrupt } from "effect/reactivity/Atom";
import { useId } from "react";
import { useWhy } from "../../hooks/useWhy";
import { useWords } from "../../i18n/messages";
import { toolIcon } from "../../lib/icons";
import {
  matchAtom,
  matchProgressAtom,
  matchTargetsAtom,
} from "../../lib/shoot/match-atoms";
import { Needing } from "../attention/Needing";
import { CollapsibleSection } from "../controls/CollapsibleSection";

/** Gives the chosen photos the light and colors of the one on screen. */
export function MatchSection() {
  const t = useWords();
  const status = useId();
  const isMatching = useAtomValue(matchAtom).waiting;
  return (
    <CollapsibleSection
      title={t("match")}
      id="sidebarSectionCollapsedMatch"
      icon={toolIcon("match")}
    >
      <div className="flex flex-col gap-2">
        {isMatching ? (
          <StopKey status={status} />
        ) : (
          <MatchKey status={status} />
        )}
        <div className="min-h-5">
          <HowFar id={status} />
        </div>
        <div role="status" aria-label={t("match.result")}>
          <MatchResult />
        </div>
      </div>
    </CollapsibleSection>
  );
}

function StopKey({ status }: { status: string }) {
  const t = useWords();
  const match = useAtomSet(matchAtom);
  return (
    <Button
      label={t("match.stop")}
      size="sm"
      variant="secondary"
      aria-describedby={status}
      onClick={() => match(Interrupt)}
    />
  );
}

function MatchKey({ status }: { status: string }) {
  const t = useWords();
  const match = useAtomSet(matchAtom);
  const count = useAtomValue(matchTargetsAtom).length;
  return (
    <Needing of="edits">
      {(off) => (
        <Button
          label={count > 0 ? t("match.do", { count }) : t("match.others")}
          size="sm"
          variant="secondary"
          isDisabled={count === 0 || off.isDisabled === true}
          aria-describedby={off["aria-describedby"] ?? status}
          onClick={() => match()}
        />
      )}
    </Needing>
  );
}

function HowFar({ id }: { id: string }) {
  const t = useWords();
  const progress = useAtomValue(matchProgressAtom);
  const count = useAtomValue(matchTargetsAtom).length;
  const hint = count === 0 ? t("match.chooseMore") : "";
  return (
    <Text type="supporting" id={id}>
      {progress ? t("match.matching", { ...progress }) : hint}
    </Text>
  );
}

function MatchResult() {
  const t = useWords();
  const why = useWhy();
  const result = useAtomValue(matchAtom);
  if (result.waiting) return null;
  return AsyncResult.match(result, {
    onInitial: () => null,
    // Who stopped it knows.
    onFailure: ({ cause }) =>
      Cause.hasInterruptsOnly(cause) ? null : (
        <Text type="supporting">{why(cause, t("match.failed"))}</Text>
      ),
    onSuccess: ({ value: { matched, failed } }) => (
      <Text type="supporting">
        {failed > 0
          ? t("match.doneSome", { count: matched, failed })
          : t("match.done", { count: matched })}
      </Text>
    ),
  });
}
