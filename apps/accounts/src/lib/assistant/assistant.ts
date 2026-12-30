import type { AnswersOf } from "@shikanime-studio/mcp/answers";
import type { AtomRegistry } from "effect/reactivity/AtomRegistry";
import { oneTapApps } from "@shikanime-studio/accounts-sdk/one-tap";
import { currentLanguage } from "@shikanime-studio/design/i18n";
import {
  failedIn,
  readNow,
} from "@shikanime-studio/foundation/assistant/reading";
import { newsAtomAt } from "@shikanime-studio/foundation/news/atoms";
import { tools } from "@shikanime-studio/mcp/accounts";
import { answering } from "@shikanime-studio/mcp/answers";
import { siteOf } from "@shikanime-studio/sdk/site";
import { Effect } from "effect";
import { authorizedClientsAtom } from "../atoms";
import { SITE } from "../config";

/**
 * What Accounts answers an assistant. Never add how someone signs in, their
 * sessions or their address: an assistant passes on all that it is told.
 */

const failed = failedIn("Accounts");

/** As many as fit in an answer when none are asked for. */
const Usual = 30;

export const answersFor = (
  registry: AtomRegistry,
): AnswersOf<typeof tools> => ({
  list_news: ({ limit = Usual }) =>
    readNow(registry, newsAtomAt(SITE)).pipe(
      Effect.mapError(failed),
      Effect.map(({ items }) => ({
        value: {
          total: items.length,
          news: items
            .slice(0, limit)
            .map(({ app, words, path, toldAt, state }) => ({
              app: oneTapApps[app],
              ...words[currentLanguage()],
              page: `${siteOf(app)}${path}`,
              at: new Date(toldAt).toISOString(),
              isRead: state === "read",
            })),
        },
      })),
    ),

  list_connected_apps: () =>
    readNow(registry, authorizedClientsAtom).pipe(
      Effect.mapError(failed),
      Effect.map((clients) => ({
        value: {
          apps: clients.map(({ name, scopes, authorizedAt }) => ({
            name: name ?? "An app without a name",
            mayUse: scopes,
            since: authorizedAt,
          })),
        },
      })),
    ),
});

export const answerAssistant = (registry: AtomRegistry) =>
  answering("Accounts", tools, answersFor(registry));
