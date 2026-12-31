import { Allowed } from "@shikanime-studio/foundation/access/allowed";
import { boitesPermission } from "@shikanime-studio/foundation/boites/permission";
import { WindowPage } from "../navigation/WindowPage";

/** Leads to Accounts, where someone lets Fade keep files in Boites. */
export function AllowBoites() {
  return (
    <WindowPage>
      <Allowed permission={boitesPermission} app="Fade" home="/projects" />
    </WindowPage>
  );
}
