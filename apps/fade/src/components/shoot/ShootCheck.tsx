import { Button } from "@astryxdesign/core/Button";
import { Text } from "@astryxdesign/core/Text";
import { useAtom, useAtomValue } from "@effect/atom-react";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { Interrupt } from "effect/reactivity/Atom";
import { useId } from "react";
import { useWords } from "../../i18n/messages";
import { hasPeopleAtom } from "../../lib/plugins/plugin-atoms";
import { sortedShootAtom } from "../../lib/shoot/findings-atoms";
import {
  checkProgressAtom,
  checkShootAtom,
  uncheckedAtom,
} from "../../lib/shoot/shoot-atoms";

/** Starts looking at the photos, says how far that is, and stops it. */
export function ShootCheck() {
  const t = useWords();
  const status = useId();
  const [result, check] = useAtom(checkShootAtom);
  const progress = useAtomValue(checkProgressAtom);
  const unchecked = useAtomValue(uncheckedAtom);
  const isStarted = useAtomValue(sortedShootAtom) !== null;
  const hasPeople = useAtomValue(hasPeopleAtom);

  const label = () => {
    const count = unchecked.length;
    if (count === 0) return t("sort.checkNone");
    return t(isStarted ? "sort.checkMore" : "sort.check", { count });
  };
  const said = () => {
    if (progress) return t("sort.checking", { ...progress });
    const last = AsyncResult.getOrElse(result, () => null);
    if (unchecked.length === 0) return t(isStarted ? "sort.all" : "sort.none");
    if (last?.lacksModel) return t("people.noModel");
    if (last && last.failed > 0) {
      return t("sort.failed", { count: last.failed });
    }
    return t(hasPeople ? "sort.how" : "sort.howWithoutPeople");
  };

  return (
    <div className="flex flex-col gap-2">
      {progress ? (
        <Button
          label={t("sort.stop")}
          size="sm"
          variant="secondary"
          aria-describedby={status}
          onClick={() => check(Interrupt)}
        />
      ) : (
        <Button
          label={label()}
          size="sm"
          variant="secondary"
          isDisabled={unchecked.length === 0}
          aria-describedby={status}
          onClick={() => check()}
        />
      )}
      <Text type="supporting" id={status} role="status">
        {said()}
      </Text>
    </div>
  );
}
