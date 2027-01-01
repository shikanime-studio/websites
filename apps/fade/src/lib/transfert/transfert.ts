import type { EmailLink } from "@shikanime-studio/transfert-sdk/recipients";
import type { NewTransfer } from "@shikanime-studio/transfert-sdk/transfer";
import type { Duration } from "effect";
import { permissionFor } from "@shikanime-studio/foundation/access/permission";
import { askApp } from "@shikanime-studio/sdk/ask";
import { make, withServerValueInitial } from "effect/reactivity/Atom";
import { PAGE_POLICY } from "../config";
import { transfertPath, TransfertRpcs } from "./contract";

/** Links of Transfert, by way of Fade's own server. */

const waiting = (within: Duration.Input) => ({ url: transfertPath, within });

const checkAccess = askApp(
  TransfertRpcs,
  waiting(PAGE_POLICY.within.access),
  (fade) => fade.check(),
);

/** Whether Fade may send. Asked again each time that something shows it. */
export const mayLinkAtom = withServerValueInitial(make(checkAccess));

/** Letting Fade send for them. */
export const transfertPermission = permissionFor({
  page: "/transfert",
  other: "Transfert",
  access: "transfert",
  check: checkAccess,
});

/** Makes the link, with room for the photos. */
export const openLink = (transfer: typeof NewTransfer.Type) =>
  askApp(TransfertRpcs, waiting(PAGE_POLICY.within.link), (fade) =>
    fade.open(transfer),
  );

export const emailLink = (
  link: { readonly id: string } & typeof EmailLink.Type,
) =>
  askApp(TransfertRpcs, waiting(PAGE_POLICY.within.link), (fade) =>
    fade.email(link),
  );

export const revokeLink = (id: string) =>
  askApp(TransfertRpcs, waiting(PAGE_POLICY.within.link), (fade) =>
    fade.revoke({ id }),
  );
