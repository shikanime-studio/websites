import { useTranslator } from "@astryxdesign/core/i18n";
import { StudioHero } from "@shikanime-studio/design";
import { AccountsSignInButton } from "../AccountsSignInButton";
import { SiteFooter } from "../Footer";
import { CalendarIcon, Images, MapPin, Users } from "../icons";
import { SignInButton } from "../SignInButton";
import { Viewfinder } from "../Viewfinder";
import { HeroArt } from "./HeroArt";

const STEP_KEYS = [
  { key: "step1", title: "landing.step1Title", body: "landing.step1Body" },
  { key: "step2", title: "landing.step2Title", body: "landing.step2Body" },
  { key: "step3", title: "landing.step3Title", body: "landing.step3Body" },
] as const;

const SHARE_POINTS = [
  "landing.sharePoint1",
  "landing.sharePoint2",
  "landing.sharePoint3",
] as const;

export function LandingPage() {
  const t = useTranslator();

  return (
    <>
      <StudioHero figure={<HeroArt />}>
        <p className="studio-label">{t("landing.eyebrow")}</p>
        <h1 className="studio-display">
          <span className="block">{t("landing.titleTop")}</span>
          <span className="block">{t("landing.titleAccent")}</span>
        </h1>
        <p className="studio-lede">{t("landing.body")}</p>
        <div className="flex flex-col items-start gap-2.5">
          <AccountsSignInButton />
          <SignInButton
            label="Continue with Google"
            size="sm"
            variant="ghost"
          />
          <p className="text-secondary text-[12px]">
            One studio account. Google stays as a fallback.
          </p>
        </div>
      </StudioHero>

      <section>
        <div className="studio-shell py-14 md:py-20">
          <p className="studio-label">{t("landing.howTitle")}</p>
          <h2 className="studio-title mt-3 max-w-xl">
            {t("landing.howHeading")}
          </h2>
          <ol className="studio-grid mt-10">
            {STEP_KEYS.map((step, index) => (
              <li className="studio-cell" key={step.key}>
                <span className="studio-label">0{String(index + 1)}</span>
                <p className="studio-heading text-xl">{t(step.title)}</p>
                <p className="text-secondary text-sm">{t(step.body)}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section
        className="border-border border-t"
        style={{ background: "var(--color-background-muted)" }}
      >
        <div className="studio-shell grid items-center gap-10 py-14 md:py-20 lg:grid-cols-[1fr_0.9fr] lg:gap-16">
          <div>
            <p className="studio-label">{t("landing.shareEyebrow")}</p>
            <h2 className="studio-title mt-3">
              {t("landing.shareTitle")}
            </h2>
            <p className="text-secondary mt-4 max-w-md text-[13.5px] leading-relaxed">
              {t("landing.shareBody")}
            </p>
            <ul className="mt-6 flex flex-col gap-3">
              {SHARE_POINTS.map((point) => (
                <li
                  className="text-primary flex items-start gap-2.5 text-[13px]"
                  key={point}
                >
                  <span className="studio-led mt-1.5" />
                  {t(point)}
                </li>
              ))}
            </ul>
            <div className="mt-7">
              <AccountsSignInButton />
            </div>
          </div>

          <div className="mx-auto w-full max-w-[380px] lg:mx-0 lg:ml-auto">
            <div className="border-border bg-body overflow-hidden border">
              <div className="border-border flex items-center justify-between border-b px-5 py-4">
                <div>
                  <p className="studio-label">Shooting recap</p>
                  <p className="text-primary mt-1 text-[13px] font-semibold">
                    Autumn portrait
                  </p>
                </div>
                <span className="studio-label studio-tag">Scheduled</span>
              </div>
              <div className="flex flex-col gap-3 px-5 py-4">
                <p className="text-secondary flex items-center gap-2 text-[11.5px]">
                  <CalendarIcon size={13} /> Sat 14 Nov · 15:30
                </p>
                <p className="text-secondary flex items-center gap-2 text-[11.5px]">
                  <MapPin size={13} /> Parc de Bercy, Paris
                </p>
                <p className="text-secondary flex items-center gap-2 text-[11.5px]">
                  <Users size={13} /> 4 people · model, helper, client
                </p>
              </div>
              <div className="border-border border-t px-5 py-4">
                <p className="studio-label">Progress</p>
                <div className="mt-3 flex items-center gap-1">
                  {[1, 2, 3, 4, 5, 6].map((step) => (
                    <span
                      className="studio-step flex-1"
                      data-state={
                        step < 3 ? "done" : step === 3 ? "current" : undefined
                      }
                      key={step}
                    />
                  ))}
                </div>
                <p className="text-secondary mt-2 text-[11px]">
                  Booked · Scheduled · Shoot day
                </p>
              </div>
              <div className="text-secondary grid grid-cols-3 gap-1.5 px-5 pb-5">
                {["first", "second", "third"].map((photo) => (
                  <Viewfinder
                    className="border-border aspect-[4/5] w-full border"
                    key={photo}
                  />
                ))}
              </div>
              <div className="border-border text-secondary flex items-center gap-1.5 border-t px-5 py-3 text-[10.5px]">
                <Images size={12} /> Private link · no account needed
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="border-border border-t">
        <div className="studio-shell flex flex-col items-center gap-4 py-16 text-center md:py-20">
          <h2 className="studio-title max-w-xl">
            {t("landing.closingTitle")}
          </h2>
          <p className="text-secondary max-w-md text-[13.5px] leading-relaxed">
            {t("landing.closingBody")}
          </p>
          <div className="mt-2 flex flex-col items-center gap-2">
            <AccountsSignInButton />
            <SignInButton
              label="Continue with Google"
              size="sm"
              variant="ghost"
            />
          </div>
        </div>
      </section>

      <SiteFooter />
    </>
  );
}
