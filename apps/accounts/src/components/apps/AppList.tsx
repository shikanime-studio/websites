import type { Secret } from "./AppSecret";
import { Card } from "@astryxdesign/core/Card";
import { Text } from "@astryxdesign/core/Text";
import { useAtomRefresh } from "@effect/atom-react";
import { StudioContentLoading } from "@shikanime-studio/design";
import { Loaded } from "@shikanime-studio/foundation/loading/loaded";
import { NotLoaded } from "@shikanime-studio/foundation/loading/not-loaded";
import { useWords } from "../../i18n/messages";
import { appsAtom } from "../../lib/atoms";
import { AppRow } from "./AppRow";

/** Every app that asks people for their account. */
export function AppList({ onSecret }: { onSecret: (secret: Secret) => void }) {
  const t = useWords();
  const refresh = useAtomRefresh(appsAtom);
  return (
    <Loaded
      atom={appsAtom}
      failed={(unread) => (
        <NotLoaded {...unread} own={() => t("apps.notAllowed")} />
      )}
      waiting={<StudioContentLoading />}
    >
      {(apps) =>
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
        )
      }
    </Loaded>
  );
}
