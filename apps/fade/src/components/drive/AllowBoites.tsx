import { Allowed } from "@shikanime-studio/foundation/boites/allowed";
import { WindowPage } from "../navigation/WindowPage";

/** Leads to Accounts, where someone lets Fade keep files in Boites. */
export function AllowBoites() {
  return (
    <WindowPage>
      <Allowed app="Fade" home="/projects" />
    </WindowPage>
  );
}
