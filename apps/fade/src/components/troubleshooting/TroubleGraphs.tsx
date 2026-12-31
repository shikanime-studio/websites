import { DragPace } from "./DragPace";
import { LastMinute } from "./LastMinute";
import { StorageUsed } from "./StorageUsed";

/** How Fade is doing, to see at a glance. */
export function TroubleGraphs() {
  return (
    <div className="flex flex-col gap-5">
      <LastMinute />
      <DragPace />
      <StorageUsed />
    </div>
  );
}
