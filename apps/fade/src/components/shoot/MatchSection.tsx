import { Button } from "@astryxdesign/core/Button";
import { Selector } from "@astryxdesign/core/Selector";
import { Text } from "@astryxdesign/core/Text";
import { useAtom, useAtomSet, useAtomValue } from "@effect/atom-react";
import { Cause } from "effect";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { Interrupt } from "effect/reactivity/Atom";
import { useId } from "react";
import { useWhy } from "../../hooks/useWhy";
import { useWords } from "../../i18n/messages";
import { toolIcon } from "../../lib/icons";
import { peopleFinderAtom } from "../../lib/plugins/plugin-atoms";
import { MatchParts } from "../../lib/shoot/match";
import {
  matchAtom,
  matchPartAtom,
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
        <PartSelector isDisabled={isMatching} />
        <MatchKey status={status} />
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

/** All of the photo, or only what is behind the people. */
function PartSelector({ isDisabled }: { isDisabled: boolean }) {
  const t = useWords();
  const [part, setPart] = useAtom(matchPartAtom);
  const canFind = useAtomValue(peopleFinderAtom) !== null;
  return (
    <Selector
      label={t("match.part")}
      size="sm"
      isDisabled={isDisabled || !canFind}
      {...(canFind ? {} : { disabledMessage: t("people.off") })}
      options={MatchParts.map((one) => ({
        value: one,
        label: t(`match.${one}`),
      }))}
      value={part}
      onChange={(next) =>
        setPart(MatchParts.find((one) => one === next) ?? "whole")
      }
    />
  );
}

/** One key that starts and stops, so that who pressed it stays on it. */
function MatchKey({ status }: { status: string }) {
  const t = useWords();
  const match = useAtomSet(matchAtom);
  const isMatching = useAtomValue(matchAtom).waiting;
  const count = useAtomValue(matchTargetsAtom).length;
  const start = count > 0 ? t("match.do", { count }) : t("match.others");
  return (
    <Needing of="edits">
      {(off) => (
        <Button
          label={isMatching ? t("match.stop") : start}
          size="sm"
          variant="secondary"
          isDisabled={!isMatching && (count === 0 || off.isDisabled === true)}
          aria-describedby={off["aria-describedby"] ?? status}
          onClick={() => (isMatching ? match(Interrupt) : match())}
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
