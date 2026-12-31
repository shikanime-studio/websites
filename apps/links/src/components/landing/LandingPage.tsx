import {
  StudioCells,
  StudioHero,
  StudioKicker,
} from "@shikanime-studio/design";
import { SignInButton } from "@shikanime-studio/foundation/auth/client";
import { GuideOffer } from "@shikanime-studio/foundation/guide/offer";
import { useWords } from "../../i18n/messages";

const Steps = ["add", "sortie", "share"] as const;

/** What Links is, for who is not signed in, and the way in. */
export function LandingPage() {
  const t = useWords();
  return (
    <>
      <StudioHero>
        <StudioKicker>{t("landing.kicker")}</StudioKicker>
        <h1 className="studio-display max-w-4xl">{t("landing.title")}</h1>
        <p className="studio-lede">{t("landing.body")}</p>
        <SignInButton hasMark={false} label={t("landing.signIn")} size="lg" />
        <GuideOffer />
      </StudioHero>
      <section className="studio-shell py-16 md:py-24">
        <StudioCells
          cells={Steps.map((step) => ({
            title: t(`landing.${step}Title`),
            body: t(`landing.${step}Body`),
          }))}
          isOrdered
          level={2}
        />
      </section>
    </>
  );
}
