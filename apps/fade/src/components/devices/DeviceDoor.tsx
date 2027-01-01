import { useAtomMount } from "@effect/atom-react";
import { useIsOnline } from "@shikanime-studio/design";
import { useStudioUser } from "@shikanime-studio/foundation/auth/client";
import { doorAtom } from "../../lib/devices/device-atoms";

/**
 * Lets the other devices of who is signed in at the folders here. It works by
 * itself, and where the devices are listed, it is told when it does not.
 */
export function DeviceDoor() {
  const user = useStudioUser();
  // Without a network nobody can come, and that is no trouble of its own.
  const isOnline = useIsOnline();
  // For another person, there is another room to wait in.
  return user && isOnline ? <OpenDoor key={user.id} /> : null;
}

function OpenDoor() {
  useAtomMount(doorAtom);
  return null;
}
