import { Badge } from "@astryxdesign/core/Badge";
import { useAtomSuspense } from "@effect/atom-react";
import { KeyRound } from "lucide-react";
import { useWords } from "../../i18n/messages";
import { accountsAtom } from "../../lib/atoms";
import { SecurityCard } from "./SecurityCard";

const GOOGLE = "Google";

/** What the account can be signed in to with. */
export function SignInMethods() {
  const t = useWords();
  const accounts = useAtomSuspense(accountsAtom).value;
  const names: Readonly<Record<string, string>> = {
    google: GOOGLE,
    credential: t("security.password"),
  };
  return (
    <SecurityCard
      icon={KeyRound}
      title={t("security.methods")}
      hint={t("security.methodsHint")}
    >
      <div className="flex flex-wrap gap-2">
        {accounts.length === 0 ? (
          <Badge variant="neutral" label={GOOGLE} />
        ) : (
          accounts.map(({ id, providerId }) => (
            <Badge
              key={id}
              variant="neutral"
              label={names[providerId] ?? providerId}
            />
          ))
        )}
      </div>
    </SecurityCard>
  );
}
