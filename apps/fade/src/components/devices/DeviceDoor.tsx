import { useAtomMount } from "@effect/atom-react";
import { useStudioUser } from "@shikanime-studio/foundation/auth/client";
import { doorAtom } from "../../lib/devices/device-atoms";

/** Lets the other devices of who is signed in at the folders here. */
export function DeviceDoor() {
  const user = useStudioUser();
  // For another person, there is another room to wait in.
  return user ? <OpenDoor key={user.id} /> : null;
}

function OpenDoor() {
  useAtomMount(doorAtom);
  return null;
}
