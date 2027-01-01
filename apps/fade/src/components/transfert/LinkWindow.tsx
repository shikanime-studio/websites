import { StudioBlockLoading } from "@shikanime-studio/design";
import { NotReached } from "@shikanime-studio/foundation/access/not-reached";
import { Loaded } from "@shikanime-studio/foundation/loading/loaded";
import { useLinkWords } from "../../hooks/transfert/useLinkFailure";
import { useWords } from "../../i18n/messages";
import {
  mayLinkAtom,
  transfertPermission,
} from "../../lib/transfert/transfert";
import { MakeLink } from "./MakeLink";

/** What the link is, or what it takes to make one. */
export function LinkWindow({
  count,
  onClose,
}: {
  count: number;
  onClose: () => void;
}) {
  const t = useWords();
  const own = useLinkWords();
  return (
    <Loaded
      atom={mayLinkAtom}
      failed={(unread) => (
        <NotReached
          ask={t("transfert.notAllowed")}
          own={own}
          permission={transfertPermission}
          unread={unread}
        />
      )}
      waiting={<StudioBlockLoading height={180} />}
    >
      {() => <MakeLink count={count} onClose={onClose} />}
    </Loaded>
  );
}
