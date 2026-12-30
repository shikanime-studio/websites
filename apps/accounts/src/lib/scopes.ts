import type { MessageKey } from "../i18n/messages";
import { accessScopes } from "@shikanime-studio/sdk/scopes";
import { Option, Schema } from "effect";

const SCOPE_WORDS: Readonly<Record<string, MessageKey>> = {
  openid: "scope.openid",
  profile: "scope.profile",
  email: "scope.email",
  offline_access: "scope.offline_access",
  [accessScopes.transfert]: "scope.transfert.send",
  [accessScopes.projects]: "scope.accounts.projects.read",
  [accessScopes["project-making"]]: "scope.accounts.projects.make",
  [accessScopes["fade-projects"]]: "scope.fade.projects.read",
  [accessScopes["fade-project-making"]]: "scope.fade.projects.make",
  [accessScopes.people]: "scope.accounts.people.find",
  [accessScopes.files]: "scope.boites.files",
  [accessScopes.sorties]: "scope.sorties.about.read",
};

/** The words for an OAuth scope, or none for one that only its app knows. */
export function scopeWords(scope: string): MessageKey | undefined {
  return Object.hasOwn(SCOPE_WORDS, scope) ? SCOPE_WORDS[scope] : undefined;
}

const Scopes = Schema.Array(Schema.String);
const readScopes = Schema.decodeUnknownOption(
  Schema.Union([Scopes, Schema.fromJsonString(Scopes)]),
);

/** D1 may hand JSON columns back as strings; never trust the shape. */
export const normalizeScopes = (value: unknown): readonly string[] =>
  Option.getOrElse(readScopes(value), () => []);
