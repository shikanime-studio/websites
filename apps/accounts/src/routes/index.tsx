import { Button } from "@astryxdesign/core/Button";
import { Text } from "@astryxdesign/core/Text";
import { OneTapPrompt } from "@shikanime-studio/app/one-tap-prompt";
import { StudioHero } from "@shikanime-studio/design";
import * as stylex from "@stylexjs/stylex";
import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { AccountPreview } from "../components/home/AccountPreview";
import { Features } from "../components/home/Features";
import { useWords } from "../i18n/messages";
import { SITE } from "../lib/config";
import { isSignedIn } from "../lib/signed-in";

const styles = stylex.create({
  lead: { maxWidth: "32rem" },
});

export const Route = createFileRoute("/")({
  loader: async () => {
    if (await isSignedIn()) {
      throw redirect({ to: "/settings" });
    }
    return null;
  },
  component: HomePage,
});

function HomePage() {
  const t = useWords();
  const navigate = useNavigate();
  return (
    <div className="pb-20">
      <OneTapPrompt
        accountsSite={SITE}
        app="accounts"
        onSignedIn={() => navigate({ to: "/settings" })}
      />
      <StudioHero>
        <h1 className="studio-display">{t("home.title")}</h1>
        <Text size="lg" textWrap="balance" xstyle={styles.lead}>
          {t("home.lead")}
        </Text>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
          <Button
            href="/login"
            label={t("home.continue")}
            variant="primary"
            size="lg"
          />
          <Button
            href="https://shikanime.studio"
            label={t("home.studio")}
            variant="secondary"
            size="lg"
          />
        </div>
      </StudioHero>

      <div className="studio-shell grid items-center gap-12 py-14 lg:grid-cols-[1.05fr_0.95fr] lg:gap-16">
        <AccountPreview />
        <Features />
      </div>
    </div>
  );
}
