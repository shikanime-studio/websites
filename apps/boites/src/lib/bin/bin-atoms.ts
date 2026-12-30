import * as Copies from "@shikanime-studio/sdk/copies";
import { BinSchema, DriveBox } from "@shikanime-studio/vfs/boites";
import { Effect, Layer, Schema } from "effect";
import * as Atom from "effect/reactivity/Atom";
import { askBoites } from "../files/ask-boites";
import { isUnavailable } from "../files/files-atoms";
import { FilesKey } from "../files/files-outbox";
import { ownerOf } from "../files/owner";

const ItemsSchema = BinSchema.fields.items;
export type BinItem = (typeof ItemsSchema.Type)[number];

const runtime = Atom.runtime(Layer.empty);
const Changes = { reactivityKeys: [FilesKey] };

/** All that is in the bin, asked for a part at a time. */
const readBin = askBoites((api) =>
  Effect.gen(function* () {
    const items: BinItem[] = [];
    let before: number | undefined;
    for (;;) {
      const page = yield* api.bin({ box: DriveBox, before });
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
  (id: string) => askBoites((api) => api.putBack({ box: DriveBox, id })),
  { ...Changes, concurrent: true },
);

/** One thing for good, or all of it. */
export const eraseAtom = runtime.fn(
  (id: string | undefined) =>
    askBoites((api) => api.erase({ box: DriveBox, id })),
  Changes,
);
