import { Button } from "@astryxdesign/core/Button";
import { Text } from "@astryxdesign/core/Text";
import { StudioHero } from "@shikanime-studio/design";
import * as stylex from "@stylexjs/stylex";
import { useWords } from "../../i18n/messages";

const styles = stylex.create({
  lead: { maxWidth: "36rem" },
});

/** What Reiya is, and where to begin. */
export function HomeHero() {
  const t = useWords();
  return (
    <StudioHero>
      <h1 className="studio-display">{t("home.title")}</h1>
      <Text size="lg" textWrap="balance" xstyle={styles.lead}>
        {t("home.lead")}
      </Text>
      <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
        <Button
          href="/explore"
          label={t("nav.explore")}
          size="lg"
          variant="primary"
        />
        <Button
          href="#for-artists"
          label={t("home.forArtists")}
          size="lg"
          variant="secondary"
        />
      </div>
    </StudioHero>
  );
}
