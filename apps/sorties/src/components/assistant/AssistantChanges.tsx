import { useAtomSubscribe } from "@effect/atom-react";
import { useRouter } from "@tanstack/react-router";
import { assistantChangesAtom } from "../../lib/assistant/assistant";

/** Shows what an assistant changed on the page that is open. */
export function AssistantChanges() {
  const router = useRouter();
  // The page of a sortie has it from its loader, and not from an atom.
  useAtomSubscribe(assistantChangesAtom, () => {
    void router.invalidate();
  });
  return null;
}
