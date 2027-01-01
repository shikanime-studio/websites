import type { Common } from "@shikanime-studio/foundation/failure";
import type { LinkFailure } from "../../lib/transfert/failures";
import { Button } from "@astryxdesign/core/Button";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { Text } from "@astryxdesign/core/Text";
import { useAtomRefresh, useAtomValue } from "@effect/atom-react";
import { Allow } from "@shikanime-studio/foundation/access/allow";
import { Cause } from "effect";
import { isFailure, isSuccess } from "effect/reactivity/AsyncResult";
import { useLinkFailure } from "../../hooks/transfert/useLinkFailure";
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
  const access = useAtomValue(mayLinkAtom);
  const again = useAtomRefresh(mayLinkAtom);
  if (isSuccess(access)) return <MakeLink count={count} onClose={onClose} />;
  return isFailure(access) ? (
    <NotYet cause={access.cause} onAgain={again} />
  ) : (
    <Skeleton height={180} />
  );
}

const needsPermission = (cause: Cause.Cause<LinkFailure | Common>) =>
  cause.reasons.some(
    (reason) =>
      Cause.isFailReason(reason) &&
      (reason.error._tag === "NotAllowed" ||
        reason.error._tag === "NotSignedIn"),
  );

function NotYet({
  cause,
  onAgain,
}: {
  cause: Cause.Cause<LinkFailure | Common>;
  onAgain: () => void;
}) {
  const t = useWords();
  const why = useLinkFailure();
  return (
    <div className="flex flex-col items-start gap-4">
      {needsPermission(cause) ? (
        <>
          <Text>{t("transfert.notAllowed")}</Text>
          <Allow onAllowed={onAgain} permission={transfertPermission} />
        </>
      ) : (
        <>
          <Text role="alert">{why(cause)}</Text>
          <Button
            label={t("transfert.again")}
            onClick={onAgain}
            variant="secondary"
          />
        </>
      )}
    </div>
  );
}
