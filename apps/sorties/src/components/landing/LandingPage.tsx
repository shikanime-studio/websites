import {
  StudioCells,
  StudioHero,
  StudioKicker,
} from "@shikanime-studio/design";
import { GuideOffer } from "@shikanime-studio/foundation/guide/offer";
import { useWords } from "../../i18n/messages";
import { SignInButton } from "../sign-in/SignInButton";

const STEPS = ["step1", "step2", "step3"] as const;
const KINDS = ["outing", "shoot"] as const;

export function LandingPage() {
  const t = useWords();

  return (
    <>
      <StudioHero>
        <StudioKicker>{t("landing.eyebrow")}</StudioKicker>
        <h1 className="studio-display max-w-4xl">{t("landing.title")}</h1>
        <p className="studio-lede">{t("landing.body")}</p>
        <SignInButton />
        <GuideOffer />
      </StudioHero>

      <section className="studio-shell flex flex-col gap-8 py-16 md:py-24">
        <div className="flex flex-col gap-4">
          <StudioKicker>{t("landing.howTitle")}</StudioKicker>
          <h2 className="studio-title">{t("landing.howHeading")}</h2>
        </div>
        <StudioCells
          cells={STEPS.map((step) => ({
            title: t(`landing.${step}Title`),
            body: t(`landing.${step}Body`),
          }))}
          isOrdered
        />
      </section>

      <section className="border-border border-t">
        <div className="studio-shell flex flex-col gap-8 py-16 md:py-24">
          <div className="flex flex-col gap-4">
            <StudioKicker>{t("landing.kindsTitle")}</StudioKicker>
            <h2 className="studio-title">{t("landing.kindsHeading")}</h2>
          </div>
          <StudioCells
            cells={KINDS.map((kind) => ({
              title: t(`kind.${kind}`),
              body: t(`landing.${kind}Body`),
            }))}
          />
        </div>
      </section>
    </>
  );
}
