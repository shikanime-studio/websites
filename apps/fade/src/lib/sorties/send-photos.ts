import type {
  FileToSend,
  ReadFiles,
  SendStep,
} from "@shikanime-studio/foundation/sending/files";
import type { SortieChoice } from "@shikanime-studio/sorties-sdk/files";
import type { FnContext } from "effect/reactivity/Atom";
import { putFiles } from "@shikanime-studio/foundation/sending/files";
import { storeFile } from "@shikanime-studio/foundation/sending/store-file";
import { randomTransferId } from "@shikanime-studio/transfert-sdk/transfer";
import { Effect } from "effect";
import { TRANSFERT_SITE } from "../config";
import { editsRuntime } from "../edits/edit-session";
import { filesToSend } from "../export/files-to-send";
import { finishSending, startSending } from "./sorties";

/** What is kept while the window is open, so that trying again goes on. */
interface Kept {
  readonly files: readonly FileToSend[];
  readonly read: ReadFiles;
  /** The link of each sortie that was tried, by its token. */
  readonly links: Map<string, string>;
}

export const keptAtom = editsRuntime.atom(({ registry }) =>
  Effect.map(filesToSend(registry), (files): Kept => ({
    files,
    read: new Map(),
    links: new Map(),
  })),
);

const linkFor = ({ links }: Kept, token: string): string => {
  const link = links.get(token) ?? randomTransferId();
  links.set(token, link);
  return link;
};

interface Sending {
  readonly sortie: SortieChoice;
  readonly report: (step: SendStep) => void;
}

/**
 * Draws the chosen photos, puts them behind a link in Transfert and then shows
 * them to everyone on the sortie, who hear of nothing before.
 */
export const sendPhotosAtom = editsRuntime.fn(
  Effect.fnUntraced(function* (
    { sortie: { token }, report }: Sending,
    get: FnContext,
  ) {
    const kept = yield* get.result(keptAtom);
    const { delivery } = yield* putFiles(
      { store: storeFile },
      (files) =>
        Effect.map(
          startSending({ token, transfer: linkFor(kept, token), files }),
          (started) => ({ ...started, site: TRANSFERT_SITE }),
        ),
      kept.files,
      kept.read,
      report,
    );
    yield* finishSending(delivery);
  }),
);
