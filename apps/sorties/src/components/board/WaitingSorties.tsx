import type { NewSortie } from "../../lib/changes";
import { NewSortieRow } from "../sortie/NewSortieRow";

/** Those that only this device has. No search hides them. */
export function WaitingSorties({ sorties }: { sorties: readonly NewSortie[] }) {
  return sorties.map((sortie) => (
    <li className="border-border border-b" key={sortie.shareToken}>
      <NewSortieRow sortie={sortie} />
    </li>
  ));
}
