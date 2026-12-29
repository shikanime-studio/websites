import { Button } from "@astryxdesign/core/Button";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { spacingVars } from "@astryxdesign/core/theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { useWords } from "../../i18n/messages";

const styles = stylex.create({
  action: { marginBlockStart: spacingVars["--spacing-2"] },
});

export function NotFound() {
  const t = useWords();
  return (
    <div className="mx-auto flex w-full max-w-md flex-col px-4 py-24">
      <div className="flex flex-col items-center gap-4 text-center">
        <span className="border-border text-primary border flex size-12 items-center justify-center text-sm font-semibold">
          ?
        </span>
        <Text color="secondary" size="sm" weight="bold">
          404
        </Text>
        <Heading level={1} type="display-3">
          {t("notFound.title")}
        </Heading>
        <Text color="secondary">{t("notFound.body")}</Text>
        <Button
          href="/"
          label={t("backHome")}
          variant="primary"
          xstyle={styles.action}
        />
      </div>
    </div>
  );
}
