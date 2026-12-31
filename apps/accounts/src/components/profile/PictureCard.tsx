import { Card } from "@astryxdesign/core/Card";
import { Divider } from "@astryxdesign/core/Divider";
import { Text } from "@astryxdesign/core/Text";
import { useAtomSuspense } from "@effect/atom-react";
import { StudioAvatar } from "@shikanime-studio/design";
import * as stylex from "@stylexjs/stylex";
import { useWords } from "../../i18n/messages";
import { session as studio } from "../../lib/auth-client";

const styles = stylex.create({
  clip: { overflow: "hidden" },
});

/** Who they are, as other people of the studio see them. */
export function PictureCard() {
  const t = useWords();
  const user = useAtomSuspense(studio.sessionAtom).value?.user;
  return (
    <Card padding={0} xstyle={styles.clip}>
      <div className="flex items-center gap-4 px-5 py-5">
        <StudioAvatar
          name={user?.name ?? user?.email ?? t("yourAccount")}
          src={user?.image}
          size="lg"
        />
        <div className="flex min-w-0 flex-col gap-1">
          <Text size="lg" weight="semibold">
            {user?.name ?? t("yourAccount")}
          </Text>
          <Text size="sm" color="secondary">
            {user?.email ?? ""}
          </Text>
        </div>
      </div>
      <Divider />
      <div className="flex flex-col gap-1 px-5 py-4">
        <Text size="sm" weight="semibold">
          {t("profile.picture")}
        </Text>
        <Text size="sm" color="secondary">
          {t("profile.pictureHint")}
        </Text>
      </div>
    </Card>
  );
}
