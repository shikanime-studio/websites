import { Allowed } from "@shikanime-studio/foundation/access/allowed";
import { planningPermission } from "@shikanime-studio/foundation/planning";
import { WindowPage } from "../navigation/WindowPage";

/** Leads to Accounts, where someone lets Fade plan sorties for them. */
export function AllowPlanning() {
  return (
    <WindowPage>
      <Allowed app="Fade" home="/projects" permission={planningPermission} />
    </WindowPage>
  );
}
