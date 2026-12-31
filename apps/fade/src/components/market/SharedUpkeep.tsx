import type { ShownModule } from "../../hooks/plugins/useModules";
import { Button } from "@astryxdesign/core/Button";
import { useAtomValue } from "@effect/atom-react";
import { isSharedModule } from "@shikanime-studio/fade-sdk/shared-module";
import { useStudioUser } from "@shikanime-studio/foundation/auth/client";
import { useNavigate } from "@tanstack/react-router";
import { getOrElse } from "effect/reactivity/AsyncResult";
import { useWords } from "../../i18n/messages";
import { mayReviewAtom } from "../../lib/market/market-atoms";
import { ReportModule } from "./ReportModule";
import { StopModule } from "./StopModule";

/** Sharing what someone made, and what to do about what others shared. */
export function SharedUpkeep({ shown }: { shown: ShownModule }) {
  const t = useWords();
  const user = useStudioUser();
  const navigate = useNavigate();
  const { module, name, stopped } = shown;
  if (module._tag === "effect" && !module.effect.origin) {
    const { key } = module.effect;
    return (
      <div>
        <Button
          isDisabled={!isSharedModule(key)}
          label={t("market.shareThis", { name })}
          size="sm"
          variant="secondary"
          onClick={() =>
            void navigate({ to: "/modules/send", search: { module: key } })
          }
        />
      </div>
    );
  }
  const listed = "listed" in module ? module.listed : undefined;
  // Those in the code of Fade are changed there.
  if (!listed || !isSharedModule(listed.id) || stopped !== undefined) {
    return null;
  }
  return (
    <div className="flex flex-wrap gap-2">
      <ReportModule module={listed.id} name={name} />
      {user && <ForAdmins module={listed.id} name={name} />}
    </div>
  );
}

function ForAdmins(about: { module: string; name: string }) {
  const isAdmin = getOrElse(useAtomValue(mayReviewAtom), () => false);
  return isAdmin ? <StopModule {...about} /> : null;
}
