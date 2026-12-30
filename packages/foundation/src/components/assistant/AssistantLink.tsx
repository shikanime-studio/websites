import type { Atom } from "effect/reactivity/Atom";
import { useAtomMount } from "@effect/atom-react";

/** Keeps an app connected to assistants, on whichever page is open. */
export function AssistantLink({
  link,
}: {
  /** What `linkAssistant` runs in. */
  link: Atom<unknown>;
}) {
  useAtomMount(link);
  return null;
}
