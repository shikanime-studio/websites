import type { NewSortie } from "../../lib/changes";
import { NewSortieRow } from "../sortie/NewSortieRow";

/** Those that only this device has. No search hides them. */
export function WaitingSorties({ sorties }: { sorties: readonly NewSortie[] }) {
  if (sorties.length === 0) return null;
  return (
    <ul className="flex flex-col">
      {sorties.map((sortie) => (
        <li className="border-border border-b" key={sortie.shareToken}>
          <NewSortieRow sortie={sortie} />
        </li>
      ))}
    </ul>
  );
}
