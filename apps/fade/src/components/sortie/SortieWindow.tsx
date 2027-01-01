import { Text } from "@astryxdesign/core/Text";
import {
  StudioBlockLoading,
  StudioLeavingButton,
} from "@shikanime-studio/design";
import { Loaded } from "@shikanime-studio/foundation/loading/loaded";
import { useSortieWords } from "../../hooks/sortie/useSortieFailure";
import { useWords } from "../../i18n/messages";
import { SORTIES_SITE } from "../../lib/config";
import { sortiesAtom, sortiesPermission } from "../../lib/sorties/sorties";
import { NotReached } from "../access/NotReached";
import { ChooseSortie } from "./ChooseSortie";

/** The sorties of someone, or what it takes to see them. */
export function SortieWindow({ count }: { count: number }) {
  const t = useWords();
  const own = useSortieWords();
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
          <NoSortie />
        ) : (
          <ChooseSortie count={count} sorties={sorties} />
        )
      }
    </Loaded>
  );
}

function NoSortie() {
  const t = useWords();
  return (
    <div className="flex flex-col items-start gap-4">
      <Text>{t("sortie.none")}</Text>
      <StudioLeavingButton
        href={SORTIES_SITE}
        label={t("sortie.plan")}
        target="_blank"
        variant="primary"
      />
    </div>
  );
}
