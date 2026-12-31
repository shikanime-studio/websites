import { Button } from "@astryxdesign/core/Button";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { useAtom } from "@effect/atom-react";
import { Flag, Undo2 } from "lucide-react";
import { useWay } from "../../hooks/judging/useWay";
import { useWords } from "../../i18n/messages";
import { withView } from "../../lib/library/filter";
import { filterAtom } from "../../lib/library/shown-atoms";

/** Every photo has its mark, and what was picked is one press away. */
export function NoneLeft({ onUndo }: { onUndo: (() => void) | undefined }) {
  const t = useWords();
  const [, setWay] = useWay();
  const [filter, setFilter] = useAtom(filterAtom);
  return (
    <div
      data-judging="together"
      className="flex min-h-0 flex-1 items-center justify-center"
    >
      <EmptyState
        title={t("judge.none")}
        icon={<Flag aria-hidden className="h-16 w-16 opacity-30" />}
        actions={
          <>
            <Button
              label={t("judge.seePicked")}
              onClick={() => {
                setWay("grid");
                setFilter(withView(filter, "picked"));
              }}
              variant="primary"
            />
            {onUndo && (
              <Button
                icon={<Undo2 aria-hidden className="h-4 w-4" />}
                label={t("judge.undo")}
                onClick={onUndo}
                variant="secondary"
              />
            )}
          </>
        }
      />
    </div>
  );
}
