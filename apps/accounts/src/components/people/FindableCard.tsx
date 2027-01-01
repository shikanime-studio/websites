import { Card } from "@astryxdesign/core/Card";
import { Switch } from "@astryxdesign/core/Switch";
import { useAtomSet, useAtomSuspense } from "@effect/atom-react";
import { nothingOwn } from "@shikanime-studio/foundation/failure";
import { useChange } from "@shikanime-studio/foundation/use-change";
import { useOnlineField } from "@shikanime-studio/foundation/use-online-only";
import { useWords } from "../../i18n/messages";
import { Findable, findableAtom } from "../../lib/atoms";
import { Client } from "../../rpc/client";

/** Whether other people find them by their name. Off until they agree. */
export function FindableCard() {
  const t = useWords();
  const onlineField = useOnlineField();
  const findable = useAtomSuspense(findableAtom).value;
  const set = useAtomSet(Client.mutation("setFindable"), {
    mode: "promiseExit",
  });
  const { change, isChanging } = useChange();

  return (
    <Card padding={5}>
      <Switch
        description={t("profile.findableHint")}
        isLoading={isChanging}
        {...onlineField}
        label={t("profile.findable")}
        onChange={(next) =>
          void change(
            () =>
              set({ payload: { findable: next }, reactivityKeys: Findable }),
            nothingOwn,
          )
        }
        value={findable}
      />
    </Card>
  );
}
