import type { AppAway } from "@shikanime-studio/sdk/ask";
import type {
  NewTransfer,
  OpenedTransfer,
} from "@shikanime-studio/transfert-sdk/transfer";
import {
  NotConnected,
  StudioFull,
  TransfertAway,
  TransfertFull,
} from "@shikanime-studio/sorties-sdk/contract";
import * as Sending from "@shikanime-studio/transfert-sdk/sending";
import { Context, Effect, Layer } from "effect";

/** The permission that someone gave Sorties to send with Transfert. */
export interface Permission {
  readonly id: string;
  readonly userId: string;
}

export interface DeliveredFile {
  readonly transfer: string;
  readonly position: number;
  readonly size: number;
  readonly body: ReadableStream<Uint8Array>;
}

/** Transfert, used in the name of the people who allowed it. */
export class Transfert extends Context.Service<
  Transfert,
  {
    /** Makes room for the files behind a new link. */
    readonly open: (
      permission: Permission,
      files: (typeof NewTransfer)["Type"],
    ) => Effect.Effect<
      (typeof OpenedTransfer)["Type"],
      NotConnected | TransfertFull | StudioFull | TransfertAway
    >;
    /** Puts one file in its place. Doing it again changes nothing. */
    readonly fill: (
      permission: Permission,
      file: DeliveredFile,
    ) => Effect.Effect<void, NotConnected | TransfertAway>;
    /** Takes the files back. The link then leads nowhere. */
    readonly revoke: (
      permission: Permission,
      transfer: string,
    ) => Effect.Effect<void, NotConnected | TransfertAway>;
  }
>()("@shikanime-studio/sorties/Transfert") {}

const away = ({ cause }: AppAway) => new TransfertAway({ cause });
const refused = () => new NotConnected();

/** Transfert at `site`, with the tokens of Accounts that `tokenOf` finds. */
export const transfertAt = ({
  site,
  tokenOf,
}: {
  readonly site: string;
  /** Fails when Accounts gives none, as after someone took it back. */
  readonly tokenOf: (permission: Permission) => Promise<string>;
}) => {
  const tokenFor = (permission: Permission) =>
    Effect.tryPromise({ try: () => tokenOf(permission), catch: refused });

  return Layer.effect(
    Transfert,
    Effect.map(Sending.Sending, ({ open, store, revoke }) => ({
      open: (permission, files) =>
        Effect.flatMap(tokenFor(permission), (token) =>
          open({ token, ...files }),
        ).pipe(
          Effect.catchTags({
            NotAuthorized: refused,
            NoRoom: () => new TransfertFull(),
            StudioFull: () => new StudioFull(),
            AppAway: away,
            TooFast: (cause) => new TransfertAway({ cause }),
            OtherFiles: (cause) => new TransfertAway({ cause }),
          }),
        ),
      fill: (permission, { transfer, ...file }) =>
        Effect.flatMap(tokenFor(permission), (token) =>
          store({ token, id: transfer, ...file }),
        ).pipe(Effect.catchTags({ NotAuthorized: refused, AppAway: away })),
      revoke: (permission, id) =>
        Effect.flatMap(tokenFor(permission), (token) =>
          revoke({ token, id }),
        ).pipe(Effect.catchTags({ NotAuthorized: refused, AppAway: away })),
    })),
  ).pipe(Layer.provide(Sending.layer({ site })));
};
