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
  const why = useWhy();
  const status = useId();
  const [result, match] = useAtom(matchAtom);
  const progress = useAtomValue(matchProgressAtom);
  const targets = useAtomValue(matchTargetsAtom);
  const last = result.waiting ? null : result;

  const said = () => {
    if (progress) return t("match.matching", { ...progress });
    return targets.length === 0 ? t("match.chooseMore") : "";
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
          <Needing of="edits">
            {(off) => (
              <Button
                label={
                  targets.length > 0
                    ? t("match.do", { count: targets.length })
                    : t("match.others")
                }
                size="sm"
                variant="secondary"
                isDisabled={targets.length === 0 || off.isDisabled === true}
                aria-describedby={off["aria-describedby"] ?? status}
                onClick={() => match()}
              />
            )}
          </Needing>
        )}
        <div className="min-h-5">
          <Text type="supporting" id={status}>
            {said()}
          </Text>
        </div>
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
