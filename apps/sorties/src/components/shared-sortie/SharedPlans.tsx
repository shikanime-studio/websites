import type { ReactNode } from "react";
import type { SharedSortie } from "../../lib/types";
import { ConventionPanel } from "../convention/ConventionPanel";
import { Brief } from "../sortie/Brief";
import { SharedGallery } from "./SharedGallery";

/** What is going to be done, with when it can be in the middle of it. */
export function SharedPlans({
  sortie,
  children,
}: {
  sortie: SharedSortie;
  children: ReactNode;
}) {
  return (
    <>
      <Brief text={sortie.description} />
      {children}
      {sortie.convention ? <ConventionPanel slug={sortie.convention} /> : null}
      <SharedGallery sortie={sortie} />
    </>
  );
}
