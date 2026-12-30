import type { BrowserFailure } from "./internal/browser-failure";
import { causesOf, firstPlacesOf } from "./internal/causes";
import { kindOf } from "./internal/kind";

/** Where every app takes the errors of its pages, at its own address. */
export const FailuresAddress = "/api/failures";

/** For one page. What goes on for hours says nothing new after that. */
export const MostFailures = 5;

const InCode = /^[a-z_$][\w$]{0,63}$/i;
const Extension = /\b[a-z-]+-extension:\/\//;

/**
 * What is told of an error: its kind and where in the code it was. Never what
 * it says, as that can name a person or a file. Nothing, if it can't help us:
 * it was a choice to stop, an extension of the browser, or no error at all.
 */
export function failureOf(error: unknown): BrowserFailure | null {
  const kind = kindOf(error);
  if (kind === "Unknown" || kind === "AbortError") return null;
  const stack = error instanceof Error ? (error.stack ?? "") : "";
  if (Extension.test(stack)) return null;
  const places = firstPlacesOf(causesOf(error));
  return {
    kind: InCode.test(kind) ? kind : "Error",
    places: places === "" ? [] : places.split("\n"),
  };
}

const told = new Set<string>();

/** Tells our own server of an error on this page, once for each. */
export function reportFailure(error: unknown): void {
  const failure = failureOf(error);
  if (!failure || told.size >= MostFailures) return;
  const text = JSON.stringify(failure);
  if (told.has(text)) return;
  told.add(text);
  // It goes out even while the page is being left.
  navigator.sendBeacon(FailuresAddress, text);
}

const onError = ({ error }: ErrorEvent) => {
  reportFailure(error);
};
const onRejection = ({ reason }: PromiseRejectionEvent) => {
  reportFailure(reason);
};

/** Reports what nothing on this page caught. Again is the same as once. */
export function watchFailures(): void {
  if (typeof window === "undefined") return;
  window.addEventListener("error", onError);
  window.addEventListener("unhandledrejection", onRejection);
}
