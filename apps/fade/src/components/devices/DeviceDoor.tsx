import { useAtomMount, useAtomValue } from "@effect/atom-react";
import { useIsOnline } from "@shikanime-studio/design";
import { useAttention } from "@shikanime-studio/foundation/attention";
import { useStudioUser } from "@shikanime-studio/foundation/auth/client";
import { useWords } from "../../i18n/messages";
import { doorAtom, isDoorStuckAtom } from "../../lib/devices/device-atoms";

/**
 * Lets the other devices of who is signed in at the folders here. It works by
 * itself, and only tells when it does not.
 */
export function DeviceDoor() {
  const user = useStudioUser();
  // Without a network nobody can come, and that is no trouble of its own.
  const isOnline = useIsOnline();
  // For another person, there is another room to wait in.
  return user && isOnline ? <OpenDoor key={user.id} /> : null;
}

function OpenDoor() {
  const t = useWords();
  useAtomMount(doorAtom);
  useAttention(
    useAtomValue(isDoorStuckAtom)
      ? {
          id: "devices",
          what: t("devices.stuck"),
          help: t("devices.stuckHelp"),
        }
      : undefined,
  );
  return null;
}
