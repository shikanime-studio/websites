import type { ProfileDraft } from "../lib/draft";
import { useAtom, useAtomValue } from "@effect/atom-react";
import * as Outbox from "@shikanime-studio/app/outbox";
import { Cause } from "effect";
import { getOrElse, isInitial, isWaiting } from "effect/reactivity/AsyncResult";
import { useState } from "react";
import { useWords } from "../i18n/messages";
import { myProfileAtom } from "../lib/atoms";
import { profileWith } from "../lib/changes";
import { EMPTY_PROFILE, profileDraftAtom } from "../lib/draft";
import { useChange, useChanges } from "../lib/outbox";

const AT_PREFIX = /^@/;

/** How far saving has come. A save that waits for the network is at rest. */
type Saving =
  | { readonly state: "rest" | "saving" | "saved" }
  | { readonly state: "failed"; readonly reason: string };

/** One's own page: as it was saved, with what is typed on top. */
export function useMyProfile() {
  const t = useWords();
  const [saving, setSaving] = useState<Saving>({ state: "rest" });
  const read = useAtomValue(myProfileAtom);
  const changes = useChanges();
  const known = getOrElse(read, () => null);
  const [draft, setDraft] = useAtom(profileDraftAtom);
  // What was just saved, until it has been read back.
  const [sent, setSent] = useState<ProfileDraft | null>(null);
  const perform = useChange();
  const profile: ProfileDraft =
    draft ??
    (isWaiting(read) ? sent : null) ??
    (known && profileWith(known, changes)) ??
    EMPTY_PROFILE;

  const change = (patch: Partial<ProfileDraft>) => {
    setDraft((current) => ({ ...(current ?? profile), ...patch }));
  };

  async function save() {
    setSaving({ state: "saving" });
    const { headline, bio, location, acceptRequests } = profile;
    const exit = await perform({
      _tag: "saveMyProfile",
      headline,
      bio,
      location,
      instagram: profile.instagram.replace(AT_PREFIX, ""),
      links: profile.links.filter((link) => link.label && link.url),
      acceptRequests,
    });
    if (exit._tag === "Success") {
      setSaving({ state: exit.value === "sent" ? "saved" : "rest" });
      setSent(profile);
      setDraft(null);
      return;
    }
    const error = Cause.squash(exit.cause);
    setSaving({
      state: "failed",
      reason:
        (error instanceof Outbox.ChangeRefused && error.reason) ||
        t("profile.saveFailed"),
    });
  }

  return {
    profile,
    /** The one in Accounts. Null until they choose one there. */
    handle: known?.handle ?? null,
    /** False while an empty form would be saved over what is not read yet. */
    isKnown: draft !== null || !isInitial(read),
    change,
    save,
    saving,
  };
}

/** What the parts of the form are given: the page, and how to change it. */
export type ProfileForm = ReturnType<typeof useMyProfile>;
