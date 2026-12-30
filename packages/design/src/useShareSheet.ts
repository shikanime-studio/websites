import { useSyncExternalStore } from "react";

export interface Shared {
  title: string;
  /** The whole address. */
  url: string;
}

const never = () => () => {};

/**
 * On a phone its own sheet is the shortest way to a friend. A computer may have
 * one too, but there a copied link goes further.
 */
const hasSheet = () =>
  typeof navigator.share === "function" &&
  window.matchMedia("(pointer: coarse)").matches;

async function share({ title, url }: Shared) {
  try {
    await navigator.share({ title, url });
  } catch (error) {
    // Closing the sheet is an answer too.
    if (error instanceof DOMException && error.name === "AbortError") return;
    throw error;
  }
}

/**
 * Sends a link through the phone's own sheet, or null where there is none, and
 * copying it is the way.
 */
export const useShareSheet = (): typeof share | null =>
  useSyncExternalStore(never, hasSheet, () => false) ? share : null;
