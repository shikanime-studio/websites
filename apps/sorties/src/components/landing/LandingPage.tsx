import { GuideOffer } from "@shikanime-studio/app/guide/offer";
import { StudioHero, StudioKicker } from "@shikanime-studio/design";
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
        <ol className="studio-grid">
          {STEPS.map((step, index) => (
            <li className="studio-cell" key={step}>
              <span className="studio-label">{index + 1}</span>
              <h3 className="text-lg font-semibold">
                {t(`landing.${step}Title`)}
              </h3>
              <p className="text-secondary text-sm">
                {t(`landing.${step}Body`)}
              </p>
            </li>
          ))}
        </ol>
      </section>

      <section className="border-border border-t">
        <div className="studio-shell flex flex-col gap-8 py-16 md:py-24">
          <div className="flex flex-col gap-4">
            <StudioKicker>{t("landing.kindsTitle")}</StudioKicker>
            <h2 className="studio-title">{t("landing.kindsHeading")}</h2>
          </div>
          <ul className="studio-grid">
            {KINDS.map((kind) => (
              <li className="studio-cell" key={kind}>
                <h3 className="text-lg font-semibold">{t(`kind.${kind}`)}</h3>
                <p className="text-secondary text-sm">
                  {t(`landing.${kind}Body`)}
                </p>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </>
  );
}
