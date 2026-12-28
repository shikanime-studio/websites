import { Button } from "@astryxdesign/core/Button";
import { Text } from "@astryxdesign/core/Text";
import * as stylex from "@stylexjs/stylex";
import { useWords } from "../../i18n/messages";
import { Panel } from "./Panel";

const styles = stylex.create({
  action: { alignSelf: "flex-start" },
});

export function NotFound() {
  const t = useWords();
  return (
    <Panel label="404" title={t("notFound.title")}>
      <Text color="secondary">
        {t("notFound.body")}
      </Text>
      <Button
        href="/"
        label={t("notFound.home")}
        variant="primary"
        xstyle={styles.action}
      />
    </Panel>
  );
}
