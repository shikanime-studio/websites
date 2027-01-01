import type { Permission } from "@shikanime-studio/foundation/access/permission";
import type { Common } from "@shikanime-studio/foundation/failure";
import type { Unread } from "@shikanime-studio/foundation/loading/loaded";
import { Text } from "@astryxdesign/core/Text";
import { Allow } from "@shikanime-studio/foundation/access/allow";
import { NotLoaded } from "@shikanime-studio/foundation/loading/not-loaded";
import { Cause } from "effect";

interface Tagged {
  _tag: string;
}

const needsPermission = <E extends Tagged>(cause: Cause.Cause<E>) =>
  cause.reasons.some(
    (reason) =>
      Cause.isFailReason(reason) &&
      (reason.error._tag === "NotAllowed" ||
        reason.error._tag === "NotSignedIn"),
  );

interface NotReachedProps<E> {
  unread: Unread<E | Common>;
  permission: Permission;
  /** What the permission is for. */
  ask: string;
  own: (error: E) => string;
}

/** Why another app gives nothing: it was not allowed yet, or it failed. */
export function NotReached<E extends Tagged>({
  unread: { again, cause, isTrying },
  permission,
  ask,
  own,
}: NotReachedProps<E>) {
  return needsPermission(cause) ? (
    <div className="flex flex-col items-start gap-4">
      <Text>{ask}</Text>
      <Allow onAllowed={again} permission={permission} />
    </div>
  ) : (
    <NotLoaded {...{ again, cause, isTrying, own }} />
  );
}
