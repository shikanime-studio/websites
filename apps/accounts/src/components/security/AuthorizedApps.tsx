import { Text } from "@astryxdesign/core/Text";
import { useAtomSuspense } from "@effect/atom-react";
import { getOrElse } from "effect/reactivity/AsyncResult";
import { SquareArrowOutUpRight } from "lucide-react";
import { useWords } from "../../i18n/messages";
import { authorizedClientsAtom } from "../../lib/atoms";
import { AuthorizedApp } from "./AuthorizedApp";
import { SecurityCard } from "./SecurityCard";

/** The apps that were let into the account, each of which can be shut out. */
export function AuthorizedApps() {
  const t = useWords();
  const apps = getOrElse(useAtomSuspense(authorizedClientsAtom), () => []);
  return (
    <SecurityCard
      icon={SquareArrowOutUpRight}
      title={t("apps")}
      hint={t("security.appsHint")}
    >
      {apps.length === 0 ? (
        <div className="bg-body flex flex-col gap-1 px-4 py-3">
          <Text size="sm" weight="medium">
            {t("security.noApps")}
          </Text>
          <Text size="sm" color="secondary">
            {t("security.noAppsHint")}
          </Text>
        </div>
      ) : (
        <ul className="divide-border flex flex-col divide-y">
          {apps.map((app) => (
            <AuthorizedApp key={app.clientId} app={app} />
          ))}
        </ul>
      )}
    </SecurityCard>
  );
}
