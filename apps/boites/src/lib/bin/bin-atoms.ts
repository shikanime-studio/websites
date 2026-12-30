import { BinSchema, DriveBox } from "@shikanime-studio/boites-sdk/boxes";
import * as Copies from "@shikanime-studio/sdk/copies";
import { Effect, Layer, Schema } from "effect";
import * as Atom from "effect/reactivity/Atom";
import { askBoites } from "../../rpc/client";
import { isUnavailable } from "../files/files-atoms";
import { FilesKey } from "../files/files-outbox";
import { ownerOf } from "../files/owner";

const ItemsSchema = BinSchema.fields.items;
export type BinItem = (typeof ItemsSchema.Type)[number];

const runtime = Atom.runtime(Layer.empty);
const Changes = { reactivityKeys: [FilesKey] };

/** All that is in the bin, asked for a part at a time. */
const readBin = askBoites((server) =>
  Effect.gen(function* () {
    const items: BinItem[] = [];
    let before: number | undefined;
    for (;;) {
      const page = yield* server.bin({ box: DriveBox, before });
      items.push(...page.items);
      if (page.next === null) return items;
      before = page.next;
    }
  }),
);

export const binAtom = runtime
  .atom((get) =>
    Copies.deviceFirst({
      copy: Copies.device.of(["bin"], Schema.toType(ItemsSchema)),
      ask: Effect.andThen(ownerOf(get), readBin),
      away: isUnavailable,
    }),
  )
  .pipe(Atom.withReactivity([FilesKey]));

export const putBackAtom = runtime.fn(
  (id: string) => askBoites((server) => server.putBack({ box: DriveBox, id })),
  { ...Changes, concurrent: true },
);

/** One thing for good, or all of it. */
export const eraseAtom = runtime.fn(
  (id: string | undefined) =>
    askBoites((server) => server.erase({ box: DriveBox, id })),
  Changes,
);
