import { Text } from "@astryxdesign/core/Text";
import { useAtomRefresh } from "@effect/atom-react";
import { StudioBlockLoading } from "@shikanime-studio/design";
import { NotReached } from "@shikanime-studio/foundation/access/not-reached";
import { Loaded } from "@shikanime-studio/foundation/loading/loaded";
import { PlanSortie } from "@shikanime-studio/foundation/planning/plan-sortie";
import { useSortieWords } from "../../hooks/sortie/useSortieFailure";
import { useWords } from "../../i18n/messages";
import { sortiesAtom, sortiesPermission } from "../../lib/sorties/sorties";
import { ChooseSortie } from "./ChooseSortie";

/** The sorties of someone, or what it takes to see them. */
export function SortieWindow({ count }: { count: number }) {
  const t = useWords();
  const own = useSortieWords();
  const again = useAtomRefresh(sortiesAtom);
  return (
    <Loaded
      atom={sortiesAtom}
      failed={(unread) => (
        <NotReached
          ask={t("sortie.notAllowed")}
          own={own}
          permission={sortiesPermission}
          unread={unread}
        />
      )}
      waiting={<StudioBlockLoading height={180} />}
    >
      {(sorties) =>
        sorties.length === 0 ? (
          <NoSortie onPlanned={again} />
        ) : (
          <ChooseSortie count={count} sorties={sorties} />
        )
      }
    </Loaded>
  );
}

/** The first one is planned here, and is then the one to send to. */
function NoSortie({ onPlanned }: { onPlanned: () => void }) {
  const t = useWords();
  return (
    <div className="flex flex-col gap-4">
      <Text>{t("sortie.none")}</Text>
      <PlanSortie app="Fade" onPlanned={onPlanned} />
    </div>
  );
}
