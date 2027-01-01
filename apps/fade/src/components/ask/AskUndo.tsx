import type { Ended } from "../../lib/ask/chat";
import { Button } from "@astryxdesign/core/Button";
import { Text } from "@astryxdesign/core/Text";
import { useAtom, useAtomValue } from "@effect/atom-react";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { Undo2 } from "lucide-react";
import { useWords } from "../../i18n/messages";
import { canUndoAtom, undoAtom } from "../../lib/ask/undo-atoms";

/** Takes back all that an answer did, as long as nobody edited further. */
export function AskUndo({ ended: { id, edits } }: { ended: Ended }) {
  const t = useWords();
  const canUndo = AsyncResult.getOrElse(
    useAtomValue(canUndoAtom(id)),
    () => false,
  );
  const [undoing, undo] = useAtom(undoAtom(id));
  const isUndone = edits === "undone";
  return (
    <>
      <Button
        icon={<Undo2 aria-hidden className="h-4 w-4" />}
        isDisabled={!canUndo}
        isLoading={undoing.waiting}
        label={t(isUndone ? "ask.undone" : "ask.undo")}
        onClick={() => undo()}
        size="sm"
        {...(!canUndo && !isUndone && { tooltip: t("ask.cantUndo") })}
        variant="secondary"
      />
      {AsyncResult.isFailure(undoing) && !undoing.waiting && (
        <div role="alert">
          <Text type="supporting">{t("ask.notUndone")}</Text>
        </div>
      )}
    </>
  );
}
