import { Allowed } from "@shikanime-studio/foundation/access/allowed";
import { sortiesPermission } from "../../lib/sorties/sorties";
import { WindowPage } from "../navigation/WindowPage";

/** Leads to Accounts, where someone lets Fade send to their sorties. */
export function AllowSorties() {
  return (
    <WindowPage>
      <Allowed permission={sortiesPermission} app="Fade" home="/projects" />
    </WindowPage>
  );
}
