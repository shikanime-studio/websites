import { useAtomValue } from "@effect/atom-react";
import { RouterLink } from "@shikanime-studio/design/router";
import { isSuccess } from "effect/reactivity/AsyncResult";
import { useWords } from "../../i18n/messages";
import { reportedAtom } from "../../rpc/client";

/** The way to what was reported. Nobody but an admin has anything to do there. */
export function ReportsLink() {
  const t = useWords();
  if (!isSuccess(useAtomValue(reportedAtom))) return null;
  return (
    <RouterLink
      className="flex min-h-10 w-fit items-center text-sm underline"
      href="/reports"
    >
      {t("report.list")}
    </RouterLink>
  );
}
