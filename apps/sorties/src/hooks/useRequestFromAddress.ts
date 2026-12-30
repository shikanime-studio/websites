import type { SortieKind } from "../lib/sortie/sortie";
import type { PublicProfile } from "../lib/types";
import { useToast } from "@astryxdesign/core/Toast";
import { useAtomSet } from "@effect/atom-react";
import { useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { useWords } from "../i18n/messages";
import { sortieDraftAtom } from "../lib/draft";

/** What a link can say of the sortie to plan, as "Request a shoot" does. */
export interface SortieRequest {
  /** What it is for. */
  readonly kind?: SortieKind;
  /** The handle of the photographer to ask. */
  readonly for?: string;
}

/** Puts what the address asks for in the draft, then clears the address. */
export function useRequestFromAddress(
  { kind, for: handle }: SortieRequest,
  profile: PublicProfile | null,
): void {
  const t = useWords();
  const toast = useToast();
  const setDraft = useAtomSet(sortieDraftAtom);
  const navigate = useNavigate({ from: "/new" });
  useEffect(() => {
    if (!kind && !handle) return;
    const asked = profile?.acceptRequests ? profile : null;
    setDraft((current) => ({
      ...current,
      kind: asked ? "shoot" : (kind ?? current.kind),
      ...(handle
        ? { photographer: asked && { handle: asked.handle, name: asked.name } }
        : {}),
    }));
    if (handle && !asked) {
      toast({
        body: t(profile ? "public.closed" : "form.photographerUnknown"),
        type: "error",
      });
    }
    // Said once: what is chosen after that stays, also after a refresh.
    void navigate({ search: {}, replace: true });
  }, [kind, handle, navigate, profile, setDraft, t, toast]);
}
