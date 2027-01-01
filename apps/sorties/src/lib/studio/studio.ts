import type { SortiesAccess } from "./contract";
import { permissionFor } from "@shikanime-studio/foundation/access/permission";
import { askApp } from "@shikanime-studio/sdk/ask";
import { Effect } from "effect";
import { family, make, withServerValueInitial } from "effect/reactivity/Atom";
import { PAGE_POLICY } from "../config";
import { studioPath, StudioRpcs } from "./contract";

/** What someone lets Sorties do in the other apps, without leaving it. */

const where = { url: studioPath, within: PAGE_POLICY.studioWithin };

const permissionTo = (page: string, other: string, access: SortiesAccess) =>
  permissionFor({
    ...{ page, other, access },
    check: askApp(StudioRpcs, where, (sorties) => sorties.check({ access })),
  });

/** Sending files to the people on a sortie. */
export const sendingPermission = permissionTo(
  "/transfert",
  "Transfert",
  "transfert",
);

/** Finding people by their name, to invite them. */
export const peoplePermission = permissionTo("/people", "Accounts", "people");

/** Showing a sortie on their page of links. */
export const linksPermission = permissionTo("/links", "Links", "links-sorties");

/** Whether their page of links shows a sortie. */
export const isOnLinksAtom = family((token: string) =>
  withServerValueInitial(
    make(askApp(StudioRpcs, where, (sorties) => sorties.isOnLinks({ token }))),
  ),
);

const showOnLinks = (token: string) =>
  askApp(StudioRpcs, where, (sorties) => sorties.showOnLinks({ token }));

/** Shows it there, and has them allow that first where it is needed. */
export const showingOnLinks = (
  token: string,
  { isAllowed }: { readonly isAllowed: boolean },
) =>
  isAllowed
    ? showOnLinks(token)
    : Effect.andThen(linksPermission.open, showOnLinks(token));
