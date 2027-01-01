import type { BrowserContext } from "@playwright/test";
import type { SortieChoice } from "@shikanime-studio/sorties-sdk/files";
import type { Buffer } from "node:buffer";
import { NotAllowed } from "@shikanime-studio/foundation/access/contract";
import { fulfillSignedIn } from "@shikanime-studio/foundation/testings/calls";
import { NotConnected } from "@shikanime-studio/sorties-sdk/contract";
import { Effect } from "effect";
import { SortieRpcs } from "../../src/lib/sorties/contract";
import { Uploads } from "./uploads";

/**
 * The sorties of someone, and the link in Transfert that their photos go
 * behind, as far as Fade sees them. Both are held to their own tests.
 */

const Calls = /\/rpc\/sorties\/?$/;

interface Sent {
  readonly sortie: string;
  readonly names: readonly string[];
  readonly files: ReadonlyMap<number, Buffer>;
  /** Whether everyone on the sortie was told. */
  isShown: boolean;
}

export class FakeSorties {
  /** Whether they let Fade send to their sorties. */
  isAllowed = true;
  /** Whether they let Sorties use Transfert. */
  isConnected = true;
  /** Where the files go. */
  readonly uploads = new Uploads();
  /** What was sent, by the id of its link. */
  readonly sent = new Map<string, Sent>();

  sorties: readonly SortieChoice[];

  constructor(sorties: readonly SortieChoice[]) {
    this.sorties = sorties;
  }

  async serve(context: BrowserContext) {
    await context.route(Calls, (route) =>
      fulfillSignedIn(SortieRpcs, this.#handlers, route),
    );
    await this.uploads.serve(context);
    // Accounts asks them, they say yes, and are led back.
    await context.route("**/api/auth/link-social", (route) => {
      this.isAllowed = true;
      return route.fulfill({ json: { url: "/sorties?asked=NotAllowed" } });
    });
  }

  readonly #handlers = SortieRpcs.toLayer({
    list: () =>
      this.isAllowed
        ? Effect.succeed(this.sorties)
        : Effect.fail(new NotAllowed()),
    start: ({ token, transfer, files }) =>
      Effect.suspend(() => {
        if (!this.isConnected) return Effect.fail(new NotConnected());
        const link = this.sent.get(transfer) ?? {
          ...{ sortie: token, isShown: false },
          files: this.uploads.of(transfer),
          names: files.map(({ name }) => name),
        };
        this.sent.set(transfer, link);
        return Effect.succeed({
          ...{ id: transfer, uploadKey: "key", delivery: transfer },
          expiresAt: Date.now() + 86_400_000,
          arrived: [...link.files.keys()],
        });
      }),
    finish: ({ delivery }) =>
      Effect.sync(() => {
        this.sent.get(delivery)!.isShown = true;
      }),
  });
}
