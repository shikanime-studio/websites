import {
  SegmentedControl,
  SegmentedControlItem,
} from "@astryxdesign/core/SegmentedControl";
import { Text } from "@astryxdesign/core/Text";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { NothingAround } from "@shikanime-studio/images/filler";
import { Cause, Schema } from "effect";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useWords } from "../../i18n/messages";
import {
  removalsAtom,
  removeObjectAtom,
} from "../../lib/retouch/removal-atoms";
import { SpotKinds } from "../../lib/retouch/retouch";
import {
  retouchActionAtom,
  spotToolAtom,
} from "../../lib/retouch/retouch-atoms";

const isKind = Schema.is(Schema.Literals(SpotKinds));

/** What the next stroke does with what is under it. */
export function KindChoice() {
  const t = useWords();
  const { kind } = useAtomValue(spotToolAtom);
  const retouch = useAtomSet(retouchActionAtom);
  return (
    <div className="flex flex-col gap-2">
      <SegmentedControl
        label={t("retouch.kind")}
        className="h-auto! flex-wrap pointer-coarse:[&>button]:min-h-10"
        size="sm"
        value={kind}
        onChange={(value) =>
          isKind(value) && retouch({ _tag: "tool", patch: { kind: value } })
        }
      >
        {SpotKinds.map((name) => (
          <SegmentedControlItem
            key={name}
            value={name}
            label={t(`retouch.kind.${name}`)}
          />
        ))}
      </SegmentedControl>
      <RemovalStatus />
    </div>
  );
}

/** Whether something is being removed, or why it was not. */
function RemovalStatus() {
  const t = useWords();
  const removals = useAtomValue(removalsAtom);
  const result = useAtomValue(removeObjectAtom);
  const said = () => {
    if (removals.length > 0) return t("retouch.removing");
    if (!AsyncResult.isFailure(result)) return null;
    return Cause.squash(result.cause) instanceof NothingAround
      ? t("retouch.nothingAround")
      : t("retouch.notRemoved");
  };
  return (
    <div role="status" aria-label={t("retouch.removal")}>
      <Text type="supporting">{said()}</Text>
    </div>
  );
}
