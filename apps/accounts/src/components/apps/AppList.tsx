import type { Secret } from "./AppSecret";
import { Card } from "@astryxdesign/core/Card";
import { Text } from "@astryxdesign/core/Text";
import { useAtomRefresh, useAtomValue } from "@effect/atom-react";
import { StudioContentLoading } from "@shikanime-studio/design";
import { FailureText } from "@shikanime-studio/foundation/failure-text";
import { match } from "effect/reactivity/AsyncResult";
import { useWords } from "../../i18n/messages";
import { appsAtom } from "../../lib/atoms";
import { AppRow } from "./AppRow";

/** Every app that asks people for their account. */
export function AppList({ onSecret }: { onSecret: (secret: Secret) => void }) {
  const t = useWords();
  const result = useAtomValue(appsAtom);
  const refresh = useAtomRefresh(appsAtom);
  return match(result, {
    onInitial: () => <StudioContentLoading />,
    onFailure: ({ cause }) => (
      <FailureText cause={cause} own={() => t("apps.notAllowed")} />
    ),
    onSuccess: ({ value: apps }) =>
      apps.length === 0 ? (
        <Text color="secondary">{t("apps.none")}</Text>
      ) : (
        <Card padding={0}>
          <ul className="divide-border divide-y">
            {apps.map((app) => (
              <AppRow
                key={app.clientId}
                app={app}
                onChanged={refresh}
                onSecret={onSecret}
              />
            ))}
          </ul>
        </Card>
      ),
  });
}
