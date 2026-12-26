import { Button } from "@astryxdesign/core/Button";
import { useTranslator } from "@astryxdesign/core/i18n";
import { useToast } from "@astryxdesign/core/Toast";
import { useAtomSet } from "@effect/atom-react";
import { useNavigate, useRouter } from "@tanstack/react-router";
import { Exit } from "effect";
import { useState } from "react";
import { Client } from "../rpc/client";
import { SignInButton } from "./SignInButton";

/** Joining a sortie by its link, or taking the role that an invitation gives. */
export function JoinControls({
  invite,
  isSignedIn,
  standing,
  token,
}: {
  invite: string | undefined;
  isSignedIn: boolean;
  standing: "visitor" | "member" | "owner";
  token: string;
}) {
  const t = useTranslator();
  const toast = useToast();
  const router = useRouter();
  const navigate = useNavigate();
  const [isBusy, setIsBusy] = useState(false);
  const joinByInvite = useAtomSet(Client.mutation("joinByInvite"), {
    mode: "promiseExit",
  });
  const joinShared = useAtomSet(Client.mutation("joinSharedSortie"), {
    mode: "promiseExit",
  });
  const leave = useAtomSet(Client.mutation("leaveSortie"), {
    mode: "promiseExit",
  });

  if (!isSignedIn) {
    return (
      <div className="flex flex-col items-start gap-2">
        <p className="text-secondary text-sm">
          {invite ? t("join.inviteHint") : t("join.hint")}
        </p>
        <SignInButton
          callbackURL={
            invite ? `/s/${token}?invite=${invite}` : `/s/${token}`
          }
          label={invite ? t("join.signInInvite") : t("join.signIn")}
          size="md"
        />
      </div>
    );
  }

  const reactivityKeys = [{ plan: [token] }, "sorties"];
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
    // An invitation is used up here; joining again would only repeat it.
    if (invite) {
      await navigate({ to: "/s/$token", params: { token }, search: {} });
    }
    await router.invalidate();
  };

  if (invite) {
    return (
      <div className="flex flex-col items-start gap-2">
        <p className="text-secondary text-sm">{t("join.inviteHint")}</p>
        <Button
          isLoading={isBusy}
          label={t("join.accept")}
          onClick={() => {
            void settle(
              joinByInvite({
                payload: { shareToken: token, inviteToken: invite },
                reactivityKeys,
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
        <p className="text-sm">{t("join.in")}</p>
        <Button
          isLoading={isBusy}
          label={t("join.leave")}
          onClick={() => {
            void settle(
              leave({ payload: { token }, reactivityKeys }),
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
      <p className="text-secondary text-sm">{t("join.hint")}</p>
      <Button
        isLoading={isBusy}
        label={t("join.cta")}
        onClick={() => {
          void settle(
            joinShared({ payload: { token }, reactivityKeys }),
            "join.failed",
          );
        }}
        variant="primary"
      />
    </div>
  );
}
