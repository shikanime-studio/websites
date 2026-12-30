import type { EmailLink } from "@shikanime-studio/sdk/recipients";
import type {
  NewTransfer,
  OpenedTransfer,
  TransferId,
} from "@shikanime-studio/sdk/transfer";
import type { Effect as EffectType } from "effect";
import type { RpcGroup } from "effect/rpc";
import { askApp } from "@shikanime-studio/sdk/ask";
import { fileUrl } from "@shikanime-studio/sdk/transfer";
import { Effect } from "effect";
import { sendPath, SendRpcs } from "./contract";
import { FileNotStored, NoAnswer } from "./failures";
import { upload } from "./upload";

type Calls = RpcGroup.Rpcs<typeof SendRpcs>;

const ask = <A, E>(use: Parameters<typeof askApp<Calls, A, E>>[2]) =>
  askApp(SendRpcs, { url: sendPath, within: "30 seconds" }, use);

const silence = {
  AppAway: (cause: unknown) => new NoAnswer({ cause }),
  RpcClientError: (cause: unknown) => new NoAnswer({ cause }),
};

/** The slowest connection that is waited for, in bytes per second. */
const crawl = 16 * 1024;

/** What the page asks of the server of its app, and of Transfert. */
export const sendServer = {
  check: ask((app) => app.check()).pipe(Effect.catchTags(silence)),
  open: (transfer: (typeof NewTransfer)["Type"]) =>
    ask((app) => app.open(transfer)).pipe(Effect.catchTags(silence)),
  email: (
    link: {
      readonly id: (typeof TransferId)["Type"];
    } & (typeof EmailLink)["Type"],
  ) => ask((app) => app.email(link)).pipe(Effect.catchTags(silence)),
  revoke: (id: string) =>
    ask((app) => app.revoke({ id })).pipe(Effect.catchTags(silence)),
  store: (
    link: Pick<(typeof OpenedTransfer)["Type"], "id" | "uploadKey"> & {
      readonly site: string;
    },
    position: number,
    { name, blob }: { readonly name: string; readonly blob: Blob },
    onSent: (bytes: number) => void,
  ): EffectType.Effect<void, FileNotStored> => {
    const lost = () => new FileNotStored({ name, status: null });
    return upload({
      method: "PUT",
      address: fileUrl(link.site, link.id, position),
      headers: { authorization: `Bearer ${link.uploadKey}` },
      body: blob,
      onSent,
    }).pipe(
      Effect.timeoutOrElse({
        duration: `${15 + Math.ceil(blob.size / crawl)} seconds`,
        orElse: () => Effect.fail(lost()),
      }),
      Effect.catchTag("UploadLost", lost),
      Effect.flatMap((status) =>
        status >= 200 && status < 300
          ? Effect.void
          : Effect.fail(new FileNotStored({ name, status })),
      ),
    );
  },
};
export type SendServer = typeof sendServer;
