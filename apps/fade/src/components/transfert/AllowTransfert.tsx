import { Allowed } from "@shikanime-studio/foundation/access/allowed";
import { transfertPermission } from "../../lib/transfert/transfert";
import { WindowPage } from "../navigation/WindowPage";

/** Leads to Accounts, where someone lets Fade send with Transfert. */
export function AllowTransfert() {
  return (
    <WindowPage>
      <Allowed permission={transfertPermission} app="Fade" home="/projects" />
    </WindowPage>
  );
}
