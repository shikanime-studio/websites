import { Text } from "@astryxdesign/core/Text";
import { spacingVars } from "@astryxdesign/core/theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Link } from "@tanstack/react-router";
import { useWords } from "../../i18n/messages";

const styles = stylex.create({
  footnote: { marginBlockStart: spacingVars["--spacing-6"] },
});

/** Where to change one's mind later. */
export function ConsentFootnote() {
  const t = useWords();
  return (
    <Text size="sm" color="secondary" justify="center" xstyle={styles.footnote}>
      {t("consent.footnote")}{" "}
      <Link
        to="/settings/security"
        className="hover:text-primary font-medium transition-colors"
      >
        {t("apps")}
      </Link>
    </Text>
  );
}
