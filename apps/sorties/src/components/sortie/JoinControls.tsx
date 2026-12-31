import type { CallError } from "../../hooks/useWhy";
import type { SharedSortie } from "../../lib/types";
import { Button } from "@astryxdesign/core/Button";
import { useToast } from "@astryxdesign/core/Toast";
import { useRouter } from "@tanstack/react-router";
import { Exit } from "effect";
import { useState } from "react";
import { useWhy } from "../../hooks/useWhy";
import { useWords } from "../../i18n/messages";
import { useChange } from "../../lib/outbox";
import { SignInButton } from "../sign-in/SignInButton";

/** Joining a sortie by its link, or leaving it. */
export function JoinControls({
  isOver,
  isSignedIn,
  sortie: { shareToken: token },
  standing,
}: {
  isOver: boolean;
  isSignedIn: boolean;
  sortie: Pick<SharedSortie, "shareToken">;
  standing: "visitor" | "member" | "owner";
}) {
  const t = useWords();
  const why = useWhy();
  const toast = useToast();
  const router = useRouter();
  const [isBusy, setIsBusy] = useState(false);
  const perform = useChange();
  if (!isSignedIn) {
    return (
      <div className="flex flex-col items-start gap-2">
        <SignInButton
          callbackURL={`/s/${token}`}
          label={t("join.signIn")}
          size="md"
        />
      </div>
    );
  }

  const settle = async (call: Promise<Exit.Exit<unknown, CallError>>) => {
    setIsBusy(true);
    const exit = await call;
    setIsBusy(false);
    if (Exit.isFailure(exit)) {
      toast({ body: why(exit.cause), type: "error" });
      return;
    }
    if (exit.value === "waiting") return;
    await router.invalidate();
  };

  if (standing === "owner") return null;
  if (standing === "member") {
    return (
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm">{t(isOver ? "join.was" : "join.in")}</p>
        <Button
          isLoading={isBusy}
          label={t("join.leave")}
          onClick={() => {
            void settle(perform({ _tag: "leaveSortie", token }));
          }}
          size="sm"
          variant="ghost"
        />
      </div>
    );
  }
  return (
    <div className="flex flex-col items-start gap-2">
      <Button
        isLoading={isBusy}
        label={t("join.cta")}
        onClick={() => {
          void settle(perform({ _tag: "joinSharedSortie", token }));
        }}
        variant="primary"
      />
    </div>
  );
}
