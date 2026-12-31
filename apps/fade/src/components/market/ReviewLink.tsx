import { useAtomValue } from "@effect/atom-react";
import { useStudioUser } from "@shikanime-studio/foundation/auth/client";
import { Link } from "@tanstack/react-router";
import { getOrElse } from "effect/reactivity/AsyncResult";
import { useWords } from "../../i18n/messages";
import { mayReviewAtom } from "../../lib/market/market-atoms";

interface ReviewLinkProps {
  workspace: string | undefined;
}

/** The way to what people sent. Nobody but an admin has anything to do there. */
export function ReviewLink({ workspace }: ReviewLinkProps) {
  const user = useStudioUser();
  return user ? <ForAdmins workspace={workspace} /> : null;
}

function ForAdmins({ workspace }: ReviewLinkProps) {
  const t = useWords();
  if (!getOrElse(useAtomValue(mayReviewAtom), () => false)) return null;
  return (
    <Link
      className="flex min-h-11 items-center text-sm underline sm:min-h-0"
      search={{ workspace }}
      to="/modules/review"
    >
      {t("market.review")}
    </Link>
  );
}
