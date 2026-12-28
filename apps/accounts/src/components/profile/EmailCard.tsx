import { Badge } from "@astryxdesign/core/Badge";
import { Card } from "@astryxdesign/core/Card";
import { Text } from "@astryxdesign/core/Text";
import { useAtomSuspense } from "@effect/atom-react";
import * as stylex from "@stylexjs/stylex";
import { Mail } from "lucide-react";
import { useWords } from "../../i18n/messages";
import { session as studio } from "../../lib/auth-client";

const styles = stylex.create({
  clip: { overflow: "hidden" },
});

/** The address they sign in with, which can't be changed here. */
export function EmailCard() {
  const t = useWords();
  const user = useAtomSuspense(studio.sessionAtom).value?.user;
  const verified = user?.emailVerified ?? false;
  return (
    <Card padding={0} xstyle={styles.clip}>
      <div className="flex items-start gap-4 px-5 py-4">
        <span className="border-border text-primary border mt-0.5 flex size-9 shrink-0 items-center justify-center">
          <Mail size={16} aria-hidden />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <Text weight="medium">{t("profile.email")}</Text>
            <Badge
              variant={verified ? "info" : "warning"}
              label={t(verified ? "profile.verified" : "profile.notVerified")}
            />
          </div>
          <Text size="sm" color="secondary">
            {user?.email ?? ""}
          </Text>
          <Text size="sm" color="secondary">
            {t("profile.emailHint")}
          </Text>
        </div>
      </div>
    </Card>
  );
}
