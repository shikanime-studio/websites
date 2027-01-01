import type { StartSchema } from "@shikanime-studio/sorties-sdk/files";
import type { Duration } from "effect";
import { permissionFor } from "@shikanime-studio/foundation/access/permission";
import { askApp } from "@shikanime-studio/sdk/ask";
import { make, withServerValueInitial } from "effect/reactivity/Atom";
import { PAGE_POLICY } from "../config";
import { SortieRpcs, sortiesPath } from "./contract";

/** The sorties that someone is on, by way of Fade's own server. */

const waiting = (within: Duration.Input) => ({ url: sortiesPath, within });

const listSorties = askApp(
  SortieRpcs,
  waiting(PAGE_POLICY.within.sorties),
  (fade) => fade.list(),
);

/** Asked again each time that something begins to show them. */
export const sortiesAtom = withServerValueInitial(make(listSorties));

/** Letting Fade send to them. */
export const sortiesPermission = permissionFor({
  page: "/sorties",
  other: "Sorties",
  access: "sorties-files",
  check: listSorties,
});

/** Makes the link in Transfert. Fade waits for Sorties, which waits for it. */
export const startSending = (to: typeof StartSchema.Type) =>
  askApp(SortieRpcs, waiting(PAGE_POLICY.within.sending), (fade) =>
    fade.start(to),
  );

export const finishSending = (delivery: string) =>
  askApp(SortieRpcs, waiting(PAGE_POLICY.within.sent), (fade) =>
    fade.finish({ delivery }),
  );
