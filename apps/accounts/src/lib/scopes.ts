import type { MessageKey } from "../i18n/messages";

const SCOPE_WORDS: Readonly<Record<string, MessageKey>> = {
  openid: "scope.openid",
  profile: "scope.profile",
  email: "scope.email",
  offline_access: "scope.offline_access",
};

/** The words for an OAuth scope, or none for one that only its app knows. */
export function scopeWords(scope: string): MessageKey | undefined {
  return Object.hasOwn(SCOPE_WORDS, scope) ? SCOPE_WORDS[scope] : undefined;
}
