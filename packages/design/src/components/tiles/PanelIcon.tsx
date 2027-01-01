import type { TilePanel } from "../../tiles/tiles-context";
import { WarningIcon } from "../icons/WarningIcon";

/**
 * What a title starts with. A warning sign takes its place while something is
 * wrong in the panel, so that the name stays where it is. Without a name the
 * icon is all that tells the panel, so the sign lies on its corner.
 */
export function PanelIcon({
  panel: { icon, trouble },
  isNamed,
}: {
  panel: TilePanel;
  isNamed: boolean;
}) {
  if (!trouble) return icon;
  if (isNamed) return <WarningIcon />;
  return (
    <span className="studio-tiles__warned">
      {icon}
      <WarningIcon />
    </span>
  );
}
