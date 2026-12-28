import type { MessageKey } from "../i18n/messages";
import { accessScopes } from "@shikanime-studio/app/access/scopes";

const SCOPE_WORDS: Readonly<Record<string, MessageKey>> = {
  openid: "scope.openid",
  profile: "scope.profile",
  email: "scope.email",
  offline_access: "scope.offline_access",
  [accessScopes.transfert]: "scope.transfert.send",
};

/** The words for an OAuth scope, or none for one that only its app knows. */
export function scopeWords(scope: string): MessageKey | undefined {
  return Object.hasOwn(SCOPE_WORDS, scope) ? SCOPE_WORDS[scope] : undefined;
}
