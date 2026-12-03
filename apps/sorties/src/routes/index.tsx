import { Button } from "@astryxdesign/core/Button";
import { useAtomSuspense } from "@effect/atom-react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Suspense } from "react";
import { ArrowRight, CalendarIcon, MapPin, SortiesMark } from "../components/marks";
import { MESSAGES } from "../i18n";
import { sortiesAtom } from "../lib/atoms";
import { authClient } from "../lib/auth-client";
import { formatDay } from "../lib/sortie";

export const Route = createFileRoute("/")({
  component: () => (
    <Suspense fallback={<Boot />}>
      <Home />
    </Suspense>
  ),
});

function Boot() {
  return (
    <div className="studio-shell flex min-h-[62vh] items-center">
      <span className="so-eyebrow">{MESSAGES.common.loading}</span>
    </div>
  );
}

function Home() {
  const sorties = useAtomSuspense(sortiesAtom).value;
  return sorties.length === 0 ? <Landing /> : <Dashboard sorties={sorties} />;
}

function Landing() {
  return (
    <div>
      <section className="studio-shell so-band">
        <p className="so-eyebrow">{MESSAGES.landing.eyebrow}</p>
        <h1 className="so-display mt-6 text-[clamp(2.6rem,7.5vw,5.25rem)]">
          {MESSAGES.landing.title}
          <br />
          <strong>{MESSAGES.landing.titleAccent}</strong>
        </h1>
        <p className="so-lede mt-8">{MESSAGES.landing.body}</p>
        <div className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-4">
          <SignInButton />
          <span className="text-[12px] text-[var(--so-ink-faint)]">
            {MESSAGES.landing.note}
          </span>
        </div>
      </section>

      <hr className="so-rule" />

      <section className="studio-shell so-band--tight">
        <ol className="m-0 grid list-none grid-cols-1 gap-x-12 gap-y-8 p-0 sm:grid-cols-2 lg:grid-cols-4">
          {[
            MESSAGES.landing.step1,
            MESSAGES.landing.step2,
            MESSAGES.landing.step3,
            MESSAGES.landing.step4,
          ].map((step, index) => (
            <li key={step} className="border-t border-[var(--so-line)] pt-4">
              <span className="so-num text-[11px] text-[var(--so-ink-faint)]">
                {String(index + 1).padStart(2, "0")}
              </span>
              <p className="mt-2 text-[13.5px] leading-relaxed text-[var(--so-ink-soft)]">
                {step}
              </p>
            </li>
          ))}
        </ol>
      </section>

      <hr className="so-rule" />

      <section className="studio-shell so-band--tight flex flex-wrap items-center justify-between gap-6">
        <div className="flex items-center gap-3 text-[var(--so-ink-soft)]">
          <SortiesMark size={26} />
          <span className="text-[13px]">
            Availability only. Event titles never leave your calendar.
          </span>
        </div>
        <span className="text-[12px] text-[var(--so-ink-faint)]">
          A Shikanime Studio tool
        </span>
      </section>
    </div>
  );
}

function SignInButton() {
  return (
    <Button
      label={MESSAGES.nav.signIn}
      variant="primary"
      size="lg"
      icon={<CalendarIcon size={16} />}
      onClick={() => {
        void authClient.signIn.social({
          provider: "google",
          callbackURL: "/",
        });
      }}
    />
  );
}

function Dashboard({
  sorties,
}: {
  sorties: ReadonlyArray<{
    id: number;
    title: string;
    placeName: string;
    shareToken: string;
    participantCount: number;
    joinedCount: number;
    syncedCount: number;
    proposedStart: number | null;
    timezone: string;
    status: string;
  }>;
}) {
  return (
    <div className="studio-shell so-band">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <p className="so-eyebrow">{MESSAGES.home.greeting}</p>
          <h1 className="so-display mt-4 text-[clamp(2rem,4.5vw,3.1rem)]">
            {sorties.length}
            {" "}
            {sorties.length === 1 ? "sortie" : "sorties"}
          </h1>
        </div>
        <Link
          to="/new"
          className="text-[13px] text-[var(--so-ink)] no-underline underline-offset-4 hover:underline"
        >
          {MESSAGES.nav.newSortie} →
        </Link>
      </div>

      <ul className="mt-12 grid list-none grid-cols-1 gap-0 p-0">
        {sorties.map((sortie) => (
          <li key={sortie.id}>
            <Link
              to="/s/$token"
              params={{ token: sortie.shareToken }}
              className="group flex flex-wrap items-baseline justify-between gap-x-8 gap-y-2 border-t border-[var(--so-line)] py-6 no-underline"
            >
              <div className="min-w-0">
                <h2 className="studio-display m-0 text-[1.35rem] text-[var(--so-ink)]">
                  {sortie.title}
                </h2>
                <p className="m-0 mt-1 flex items-center gap-1.5 text-[12.5px] text-[var(--so-ink-soft)]">
                  {sortie.placeName ? (
                    <>
                      <MapPin size={13} />
                      {sortie.placeName}
                    </>
                  ) : (
                    "No place yet"
                  )}
                </p>
              </div>
              <div className="flex items-center gap-6 text-[12px] text-[var(--so-ink-faint)]">
                <span className="so-num">
                  {sortie.joinedCount}/{sortie.participantCount}
                  {" "}
                  {MESSAGES.home.joined}
                </span>
                <span className="so-num">
                  {sortie.syncedCount} synced
                </span>
                <span className="flex items-center gap-1.5 text-[var(--so-ink)]">
                  {sortie.proposedStart
                    ? formatDay(sortie.proposedStart, sortie.timezone)
                    : MESSAGES.home.planning}
                  <ArrowRight
                    size={14}
                    className="transition-transform group-hover:translate-x-0.5"
                  />
                </span>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
