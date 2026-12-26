import type { AsyncResult } from "effect/reactivity/AsyncResult";
import type { UserPreferencesRowType } from "../rpc/contract";
import type { Locale } from "../schema";
import { Schema } from "effect";
import { isSuccess } from "effect/reactivity/AsyncResult";
import { Client, setUserPreferences } from "../rpc/client";

const STORAGE_KEY = "sorties:lang";

const StoredLanguage = Schema.Literals(["en", "fr", "ja"] as const);

const decodeLocale = Schema.decodeUnknownOption(StoredLanguage);

export type UserPreferencesResponse = UserPreferencesRowType | null;

/** Priority chain: account > browser (localStorage) > system (navigator). */
export interface Preferences {
  accountLocale: Locale | null;
}

function systemLocale(): Locale {
  if (typeof window === "undefined") {
    return "en";
  }
  const decoded = decodeLocale(window.navigator.language.slice(0, 2));
  return decoded._tag === "Some" ? decoded.value : "en";
}

function browserLocale(): Locale | undefined {
  if (typeof window === "undefined") {
    return undefined;
  }
  const stored = window.localStorage.getItem(STORAGE_KEY);
  if (stored === null) {
    return undefined;
  }
  const decoded = decodeLocale(stored);
  return decoded._tag === "Some" ? decoded.value : undefined;
}

/** Global preferences state; the account slice is unknown while loading. */
export const preferencesAtom = Client.query("getUserPreferences", undefined, {
  reactivityKeys: ["preferences"],
});

/** Unwraps the atom's AsyncResult once settled; undefined while loading/failed. */
export function accountPreferences(
  result: AsyncResult<UserPreferencesResponse | undefined, unknown>,
): Preferences | undefined {
  if (!isSuccess(result)) {
    return undefined;
  }
  const prefs: UserPreferencesResponse | undefined = result.value;
  if (prefs === undefined || prefs === null) {
    return undefined;
  }
  if (prefs.locale === null) {
    return { accountLocale: null };
  }
  const decoded = decodeLocale(prefs.locale);
  return decoded._tag === "Some" ? { accountLocale: decoded.value } : undefined;
}

/** Current locale resolved from the global state. */
export function resolveLocale(prefs: Preferences): Locale {
  return prefs.accountLocale ?? browserLocale() ?? systemLocale();
}

/** Persist a locale change to every store the user has. */
export function saveLocale(next: Locale): void {
  window.localStorage.setItem(STORAGE_KEY, next);
  void setUserPreferences(next).catch(() => {});
}

let activeLocale: Locale = "en";

const localeListeners = new Set<(locale: Locale) => void>();

/** Module-level locale: synchronous initial value, subscription for updates. */
export const currentLocale = {
  get: (): Locale => activeLocale,
  set(next: Locale): void {
    activeLocale = next;
    // The module-level resolve below runs during SSR, where there is no DOM.
    if (typeof document !== "undefined") {
      document.documentElement.lang = next;
    }
    for (const listener of localeListeners) {
      listener(next);
    }
  },
  subscribe(listener: (locale: Locale) => void): () => void {
    localeListeners.add(listener);
    return () => localeListeners.delete(listener);
  },
};

// Synchronous initial resolve; satisfies useSyncExternalStore getSnapshot.
currentLocale.set(resolveLocale({ accountLocale: null }));
