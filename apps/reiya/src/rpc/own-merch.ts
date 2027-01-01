import { OwnMerchRpcs } from "@shikanime-studio/reiya-sdk/own-merch";
import { CurrentUser } from "@shikanime-studio/sdk/session";
import { Clock, Effect } from "effect";
import { decided } from "../lib/decided";
import { adminOnly } from "../lib/own-merch/admins";
import {
  conventionsAhead,
  readArtist,
  saveArtist,
} from "../lib/own-merch/artist";
import { listOwnItems, removeItem, saveItem } from "../lib/own-merch/items";
import { addPicture } from "../lib/own-merch/pictures";
import {
  listReported,
  reportItem,
  settleReports,
} from "../lib/own-merch/reports";
import { merchPolicy } from "../lib/policy";

/** What Reiya decides, and when it is. */
const doing = Effect.gen(function* () {
  const policy = yield* decided(merchPolicy);
  return { ...policy, now: new Date(yield* Clock.currentTimeMillis) };
});

/** Who is signed in, and what the work needs besides. */
const asked = Effect.all({ user: CurrentUser, doing });

const readOwnMerch = Effect.gen(function* () {
  const { user, doing } = yield* asked;
  const ahead = yield* conventionsAhead(doing.now);
  const artist = yield* readArtist(user.id, ahead);
  return {
    artist,
    items: artist ? yield* listOwnItems(artist.id) : [],
    conventions: ahead.map(({ slug, name }) => ({ slug, name })),
  };
});

export const ownMerchHandlers = OwnMerchRpcs.of({
  getOwnMerch: () => readOwnMerch,
  saveArtist: (written) =>
    Effect.flatMap(asked, ({ user, doing }) =>
      saveArtist(user.id, written, doing),
    ),
  addPicture: (added) =>
    Effect.flatMap(asked, ({ user, doing }) =>
      addPicture(user.id, added, doing),
    ),
  saveItem: (written) =>
    Effect.flatMap(asked, ({ user, doing }) =>
      saveItem(user.id, written, doing),
    ),
  removeItem: ({ id }) =>
    Effect.flatMap(CurrentUser, (user) => removeItem(user.id, id)),
  reportItem: (said) =>
    Effect.flatMap(asked, ({ user, doing }) =>
      reportItem(user.id, said, doing),
    ),
  getReported: () =>
    Effect.flatMap(CurrentUser, ({ id }) =>
      Effect.andThen(adminOnly(id), listReported()),
    ),
  settleReports: (settled) =>
    Effect.flatMap(asked, ({ user, doing }) =>
      Effect.andThen(adminOnly(user.id), settleReports(settled, doing)),
    ),
});
