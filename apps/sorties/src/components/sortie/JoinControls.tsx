import type { SharedSortie } from "../../lib/types";
import { Button } from "@astryxdesign/core/Button";
import { useToast } from "@astryxdesign/core/Toast";
import { useAtomSet } from "@effect/atom-react";
import { useOnlineOnly } from "@shikanime-studio/app/use-online-only";
import { useNavigate, useRouter } from "@tanstack/react-router";
import { Exit } from "effect";
import { useState } from "react";
import { useWords } from "../../i18n/messages";
import { useChange } from "../../lib/outbox";
import { Client } from "../../rpc/client";
import { SignInButton } from "../sign-in/SignInButton";

/** Joining a sortie by its link, or taking the role that an invitation gives. */
export function JoinControls({
  invite,
  isOver,
  isSignedIn,
  sortie: { shareToken: token, startsLocal },
  standing,
}: {
  invite: string | undefined;
  isOver: boolean;
  isSignedIn: boolean;
  sortie: Pick<SharedSortie, "shareToken" | "startsLocal">;
  standing: "visitor" | "member" | "owner";
}) {
  const t = useWords();
  const toast = useToast();
  const router = useRouter();
  const navigate = useNavigate();
  const [isBusy, setIsBusy] = useState(false);
  const joinByInvite = useAtomSet(Client.mutation("joinByInvite"), {
    mode: "promiseExit",
  });
  const perform = useChange();
  const onlineOnly = useOnlineOnly();
  const hint = t(
    invite
      ? "join.inviteHint"
      : isOver
        ? "join.overHint"
        : startsLocal
          ? "join.datedHint"
          : "join.hint",
  );

  if (!isSignedIn) {
    return (
      <div className="flex flex-col items-start gap-2">
        <p className="text-sm">{hint}</p>
        <SignInButton
          callbackURL={invite ? `/s/${token}?invite=${invite}` : `/s/${token}`}
          label={invite ? t("join.signInInvite") : t("join.signIn")}
          size="md"
        />
      </div>
    );
  }

  const settle = async (
    call: Promise<Exit.Exit<unknown, unknown>>,
    failure: "join.failed" | "join.inviteFailed" | "join.leaveFailed",
  ) => {
    setIsBusy(true);
    const exit = await call;
    setIsBusy(false);
    if (Exit.isFailure(exit)) {
      toast({ body: t(failure), type: "error" });
      return;
    }
    if (exit.value === "waiting") return;
    // An invitation is used up here; joining again would only repeat it.
    if (invite) {
      await navigate({ to: "/s/$token", params: { token }, search: {} });
    }
    await router.invalidate();
  };

  if (invite) {
    return (
      <div className="flex flex-col items-start gap-2">
        <p className="text-sm">{hint}</p>
        <Button
          isLoading={isBusy}
          label={t("join.accept")}
          {...onlineOnly}
          onClick={() => {
            void settle(
              joinByInvite({
                payload: { shareToken: token, inviteToken: invite },
                reactivityKeys: [{ plan: [token] }, "sorties"],
              }),
              "join.inviteFailed",
            );
          }}
          variant="primary"
        />
      </div>
    );
  }
  if (standing === "owner") return null;
  if (standing === "member") {
    return (
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm">{t(isOver ? "join.was" : "join.in")}</p>
        <Button
          isLoading={isBusy}
          label={t("join.leave")}
          onClick={() => {
            void settle(
              perform({ _tag: "leaveSortie", token }),
              "join.leaveFailed",
            );
          }}
          size="sm"
          variant="ghost"
        />
      </div>
    );
  }
  return (
    <div className="flex flex-col items-start gap-2">
      <p className="text-sm">{hint}</p>
      <Button
        isLoading={isBusy}
        label={t("join.cta")}
        onClick={() => {
          void settle(
            perform({ _tag: "joinSharedSortie", token }),
            "join.failed",
          );
        }}
        variant="primary"
      />
    </div>
  );
}
