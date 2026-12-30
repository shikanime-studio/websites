import { Button } from "@astryxdesign/core/Button";
import { Text } from "@astryxdesign/core/Text";
import { useAtom, useAtomValue } from "@effect/atom-react";
import { Cause } from "effect";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { Interrupt } from "effect/reactivity/Atom";
import { useId } from "react";
import { useWhy } from "../../hooks/useWhy";
import { useWords } from "../../i18n/messages";
import { toolIcon } from "../../lib/icons";
import { hasNoGpuAtom } from "../../lib/photos/gallery-atoms";
import {
  matchAtom,
  matchProgressAtom,
  matchTargetsAtom,
} from "../../lib/shoot/match-atoms";
import { Lacking } from "../compatibility/Lacking";
import { CollapsibleSection } from "../controls/CollapsibleSection";

/** Gives the chosen photos the light and colors of the one on screen. */
export function MatchSection() {
  const t = useWords();
  const why = useWhy();
  const status = useId();
  const [result, match] = useAtom(matchAtom);
  const progress = useAtomValue(matchProgressAtom);
  const targets = useAtomValue(matchTargetsAtom);
  const hasNoGpu = useAtomValue(hasNoGpuAtom);
  const last = result.waiting ? null : result;

  const said = () => {
    if (progress) return t("match.matching", { ...progress });
    if (targets.length === 0) return t("match.chooseMore");
    return t("match.how");
  };

  return (
    <CollapsibleSection
      title={t("match")}
      id="sidebarSectionCollapsedMatch"
      icon={toolIcon("match")}
    >
      <div className="flex flex-col gap-2">
        {result.waiting ? (
          <Button
            label={t("match.stop")}
            size="sm"
            variant="secondary"
            aria-describedby={status}
            onClick={() => match(Interrupt)}
          />
        ) : (
          <Button
            label={
              targets.length > 0
                ? t("match.do", { count: targets.length })
                : t("match.others")
            }
            size="sm"
            variant="secondary"
            isDisabled={targets.length === 0 || hasNoGpu}
            aria-describedby={status}
            onClick={() => match()}
          />
        )}
        {hasNoGpu ? (
          <Lacking feature="edits" id={status} what={t("match.noGpu")} />
        ) : (
          <Text type="supporting" id={status}>
            {said()}
          </Text>
        )}
        <div role="status" aria-label={t("match.result")}>
          {last &&
            AsyncResult.match(last, {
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
            })}
        </div>
      </div>
    </CollapsibleSection>
  );
}
