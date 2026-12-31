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

/** Joins or leaves, and shows the page as it is then. */
function useAnswer(token: string) {
  const why = useWhy();
  const toast = useToast();
  const router = useRouter();
  const perform = useChange();
  const [isBusy, setIsBusy] = useState(false);
  const answer = async (_tag: "joinSharedSortie" | "leaveSortie") => {
    setIsBusy(true);
    const exit = await perform({ _tag, token });
    setIsBusy(false);
    if (Exit.isFailure(exit)) {
      toast({ body: why(exit.cause), type: "error" });
      return;
    }
    if (exit.value === "waiting") return;
    await router.invalidate();
  };
  return { answer, isBusy };
}

function Leave({ isOver, token }: { isOver: boolean; token: string }) {
  const t = useWords();
  const { answer, isBusy } = useAnswer(token);
  return (
    <div className="flex items-center justify-between gap-3">
      <p className="text-sm">{t(isOver ? "join.was" : "join.in")}</p>
      <Button
        isLoading={isBusy}
        label={t("join.leave")}
        onClick={() => {
          void answer("leaveSortie");
        }}
        size="sm"
        variant="ghost"
      />
    </div>
  );
}

function Join({ token }: { token: string }) {
  const t = useWords();
  const { answer, isBusy } = useAnswer(token);
  return (
    <div className="flex flex-col items-start gap-2">
      <Button
        isLoading={isBusy}
        label={t("join.cta")}
        onClick={() => {
          void answer("joinSharedSortie");
        }}
        variant="primary"
      />
    </div>
  );
}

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
  switch (standing) {
    case "owner":
      return null;
    case "member":
      return <Leave isOver={isOver} token={token} />;
    case "visitor":
      return <Join token={token} />;
  }
}
