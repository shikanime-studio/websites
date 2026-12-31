import { LinksRpcs } from "@shikanime-studio/links-sdk/contract";
import { CurrentUser } from "@shikanime-studio/sdk/session";
import { Settings } from "@shikanime-studio/std";
import { env } from "cloudflare:workers";
import { Clock, Effect } from "effect";
import { SORTIES_SITE } from "../lib/config";
import { addLink, changeLink, moveLink, removeLink } from "../lib/links/links";
import { readOwnPage, readPage, setAbout } from "../lib/links/page";
import { pagePolicy } from "../lib/policy";

/** What Links decides, when it is, and where Sorties is. */
const doing = Effect.gen(function* () {
  const policy = yield* Settings.decided(env)(pagePolicy);
  const now = new Date(yield* Clock.currentTimeMillis);
  return { ...policy, now, site: SORTIES_SITE };
});

export const handlersLayer = LinksRpcs.toLayer({
  getOwnPage: () =>
    Effect.gen(function* () {
      const { id } = yield* CurrentUser;
      return yield* readOwnPage(id, yield* doing);
    }),
  setAbout: ({ about }) =>
    Effect.flatMap(CurrentUser, ({ id }) => setAbout(id, about)),
  addLink: (written) =>
    Effect.gen(function* () {
      const { id } = yield* CurrentUser;
      yield* addLink(id, written, yield* doing);
    }),
  changeLink: (written) =>
    Effect.gen(function* () {
      const { id } = yield* CurrentUser;
      yield* changeLink(id, written, yield* doing);
    }),
  moveLink: (moved) =>
    Effect.flatMap(CurrentUser, ({ id }) => moveLink(id, moved)),
  removeLink: ({ id: link }) =>
    Effect.flatMap(CurrentUser, ({ id }) => removeLink(id, link)),
  getPage: ({ handle }) =>
    Effect.flatMap(doing, (reading) => readPage(handle, reading)),
});
