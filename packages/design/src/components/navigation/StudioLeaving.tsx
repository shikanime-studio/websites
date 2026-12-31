import { useLeaving } from "../../leaving/useLeaving";
import { LeavingIcon } from "../icons/LeavingIcon";

/**
 * The marker of a link that leaves the app, for a row or a card with a look of
 * its own. It goes last in the link, and is read out as "Opens Fade". Shows
 * nothing for an address of the app itself.
 */
export function StudioLeaving({
  to,
  target,
}: {
  /** The address of the link. */
  to: string;
  /** The `target` of the link, as another tab is said too. */
  target?: string | undefined;
}) {
  const said = useLeaving(to, target);
  return said === null ? null : (
    <span className="studio-leaving" data-leaving="">
      <span className="studio-leaving__said"> ({said})</span>
      <LeavingIcon />
    </span>
  );
}
