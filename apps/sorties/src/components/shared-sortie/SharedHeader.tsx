import type { SharedSortie } from "../../lib/types";
import { StatusBadge } from "../sortie/StatusBadge";

/** What the sortie is, and whether it has a date. */
export function SharedHeader({ sortie }: { sortie: SharedSortie }) {
  return (
    <header className="flex flex-col gap-3">
      <div>
        <StatusBadge status={sortie.status} />
      </div>
      <h1 className="studio-title">{sortie.title}</h1>
    </header>
  );
}
