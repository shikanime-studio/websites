import type { BrowserContext, Page } from "@playwright/test";
import type { EmailOutcome } from "@shikanime-studio/transfert-sdk/recipients";
import type { NewTransfer } from "@shikanime-studio/transfert-sdk/transfer";
import { NotAllowed } from "@shikanime-studio/foundation/access/contract";
import { fulfillSignedIn } from "@shikanime-studio/foundation/testings/calls";
import { NoRoom } from "@shikanime-studio/transfert-sdk/sending";
import { Effect } from "effect";
import {
  TransfertRpcs,
  TransfertSilent,
} from "../../src/lib/transfert/contract";
import { Uploads } from "./uploads";

const Title = /with a link$/;
const Calls = /\/rpc\/transfert\/?$/;

/** Transfert, as far as Fade sees it. It is held to its own tests. */
export class FakeTransfert {
  /** Whether they let Fade send with it. */
  isAllowed = true;
  /** Whether it answers, has no room, or is not there. */
  state: "here" | "full" | "away" = "here";
  /** How the next emails go. */
  outcome: EmailOutcome = "sent";
  /** Where the files go. */
  readonly uploads = new Uploads();
  /** The links that were made and not taken back, by their id. */
  readonly links = new Map<string, typeof NewTransfer.Type>();
  /** Every address that was emailed, in turn. */
  readonly emailed: string[] = [];

  async serve(context: BrowserContext) {
    await this.uploads.serve(context);
    await context.route(Calls, (route) =>
      fulfillSignedIn(TransfertRpcs, this.#handlers, route),
    );
    // Accounts asks them, they say yes, and are led back.
    await context.route("**/api/auth/link-social", (route) => {
      this.isAllowed = true;
      return route.fulfill({ json: { url: "/transfert?asked=NotAllowed" } });
    });
  }

  readonly #handlers = TransfertRpcs.toLayer({
    check: () => (this.isAllowed ? Effect.void : Effect.fail(new NotAllowed())),
    open: (transfer) =>
      Effect.gen({ self: this }, function* () {
        if (this.state === "away") return yield* new TransfertSilent();
        if (this.state === "full") return yield* new NoRoom();
        const id = transfer.id!;
        // As in Transfert, what a link says is set when it is made.
        if (!this.links.has(id)) this.links.set(id, transfer);
        return {
          ...{ id, uploadKey: "key", expiresAt: Date.now() + 86_400_000 },
          arrived: [...this.uploads.of(id).keys()],
        };
      }),
    email: ({ addresses }) =>
      Effect.sync(() => {
        this.emailed.push(...addresses);
        return addresses.map((address) => ({ address, outcome: this.outcome }));
      }),
    revoke: ({ id }) =>
      Effect.sync(() => {
        this.links.delete(id);
      }),
  });
}

export const linkButton = (page: Page) =>
  page.getByRole("button", { name: "A Transfert link", exact: true });

export const linkWindow = (page: Page) =>
  page.getByRole("dialog", { name: Title });
