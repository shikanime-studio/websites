import type { SortieView } from "../../lib/types";
import { Button } from "@astryxdesign/core/Button";
import { useAtomRefresh, useAtomSuspense } from "@effect/atom-react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Effect } from "effect";
import {
  Check,
  CircleAlert,
  Clock,
  Link as LinkGlyph,
  MapPin,
} from "lucide-react";
import { Suspense, useEffect, useMemo, useState } from "react";
import { ConnectCalendarButton, StudioSignInButton } from "../../components/AuthButtons";
import { AvailabilityGrid } from "../../components/AvailabilityGrid";
import { GoogleMark, ICON_STROKE, SortiesMark } from "../../components/marks";
import { MESSAGES } from "../../i18n";
import {
  joinSortie,
  leaveSortie,
  scheduleSortie,
  sessionAtom,
  sortieAtom,
  syncAvailability,
} from "../../lib/atoms";
import {
  buildGrid,
  calendarTemplateUrl,
  findWindows,
  formatDayLong,
  formatDuration,
  formatSpan,
  formatTime,
  initialsOf,
  mapEmbedUrl,
  mapLinkUrl,
} from "../../lib/sortie";

export const Route = createFileRoute("/s/$token")({
  component: () => (
    <Suspense fallback={<Boot />}>
      <SharePage />
    </Suspense>
  ),
});

/**
 * A share link that no longer resolves. Rendered, not thrown: `notFound()`
 * raised inside a Suspense boundary aborts server rendering and React falls
 * back to painting the page twice on the client.
 */
function DeadLink() {
  return (
    <div className="studio-shell so-band">
      <p className="so-eyebrow">404</p>
      <h1 className="so-display mt-4 text-[clamp(1.9rem,4.5vw,2.8rem)]">
        {MESSAGES.common.notFoundTitle}
      </h1>
      <p className="so-lede mt-3">{MESSAGES.common.notFoundBody}</p>
      <Link
        to="/"
        className="mt-8 inline-block text-[13px] text-[var(--so-ink)] underline underline-offset-4"
      >
        {MESSAGES.common.backHome}
      </Link>
    </div>
  );
}

function Boot() {
  return (
    <div className="studio-shell flex min-h-[60vh] items-center">
      <span className="so-eyebrow">{MESSAGES.common.loading}</span>
    </div>
  );
}

function SharePage() {
  const { token } = Route.useParams();
  const sortie = useAtomSuspense(sortieAtom(token)).value;
  const session = useAtomSuspense(sessionAtom).value;
  const refreshSortie = useAtomRefresh(sortieAtom(token));

  if (!sortie) {
    return <DeadLink />;
  }

  return (
    <div className="studio-shell so-band--tight">
      <header className="flex flex-wrap items-start justify-between gap-8 border-b border-[var(--so-line)] pb-8">
        <div className="min-w-0">
          <p className="so-eyebrow">
            {sortie.isOrganizer ? MESSAGES.share.organizerNote : "A sortie"}
          </p>
          <h1 className="so-display mt-3 text-[clamp(2rem,5vw,3.4rem)]">
            {sortie.title}
          </h1>
          {sortie.note ? (
            <p className="so-lede mt-3">{sortie.note}</p>
          ) : null}
        </div>
        <ShareLink token={sortie.shareToken} />
      </header>

      <MetaBand sortie={sortie} />
      <PeopleStrip sortie={sortie} />
      <MapBand sortie={sortie} />

      {sortie.status === "scheduled" && sortie.proposedStart ? (
        <ScheduledBand sortie={sortie} />
      ) : null}

      <ConflictBand sortie={sortie} onAcknowledged={refreshSortie} />

      {session ? (
        <Planner
          sortie={sortie}
          calendarConnected={session.calendarConnected}
          onChanged={refreshSortie}
        />
      ) : (
        <SignInBand token={sortie.shareToken} />
      )}
    </div>
  );
}

function ShareLink({ token }: { token: string }) {
  const [copied, setCopied] = useState(false);
  const link
    = typeof window === "undefined"
      ? `/s/${token}`
      : `${window.location.origin}/s/${token}`;

  return (
    <div className="flex items-center gap-3">
      <button
        type="button"
        onClick={() => {
          navigator.clipboard
            .writeText(link)
            .then(() => {
              setCopied(true);
              setTimeout(() => {
                setCopied(false);
              }, 1600);
            })
            .catch(() => {
              /* clipboard refused: the link is still visible in the address bar */
            });
        }}
        className="flex items-center gap-2 border border-[var(--so-line-strong)] px-3 py-1.5 text-[12px] text-[var(--so-ink-soft)] transition-colors hover:border-[var(--so-ink-soft)] hover:text-[var(--so-ink)]"
      >
        {copied ? (
          <Check size={13} strokeWidth={ICON_STROKE} />
        ) : (
          <LinkGlyph size={13} strokeWidth={ICON_STROKE} />
        )}
        {copied ? MESSAGES.common.copied : MESSAGES.common.copyLink}
      </button>
    </div>
  );
}

function MetaBand({ sortie }: { sortie: SortieView }) {
  return (
    <dl className="so-meta mt-2">
      <div className="so-meta__item">
        <dt className="so-meta__label">{MESSAGES.share.where}</dt>
        <dd className="so-meta__value m-0 flex items-center gap-1.5">
          <MapPin size={14} strokeWidth={ICON_STROKE} />
          {sortie.placeName || sortie.placeQuery || "Not chosen"}
        </dd>
      </div>
      <div className="so-meta__item">
        <dt className="so-meta__label">{MESSAGES.share.when}</dt>
        <dd className="so-meta__value m-0 flex items-center gap-1.5">
          <Clock size={14} strokeWidth={ICON_STROKE} />
          {sortie.proposedStart
            ? formatSpan(
                sortie.proposedStart,
                sortie.proposedStart + sortie.durationMinutes * 60 * 1000,
                sortie.timezone,
              )
            : `${String(sortie.horizonDays)} days, ${formatDuration(sortie.durationMinutes)} outing`}
        </dd>
      </div>
      <div className="so-meta__item">
        <dt className="so-meta__label">With</dt>
        <dd className="so-meta__value m-0">
          {sortie.organizerName}
          {" +"}
          {String(Math.max(0, sortie.participants.length - 1))}
        </dd>
      </div>
    </dl>
  );
}

function PeopleStrip({ sortie }: { sortie: SortieView }) {
  return (
    <div className="so-people mt-4 border-t border-[var(--so-line)] py-5">
      {sortie.participants.map((person) => (
        <span
          key={person.id}
          className={[
            "so-person-chip",
            person.joined ? "so-person-chip--joined" : "so-person-chip--pending",
          ].join(" ")}
        >
          <span className="so-person-chip__mark">
            {initialsOf(person.name)}
          </span>
          {person.name}
          {person.isSelf ? (
            <span className="text-[11px] text-[var(--so-ink-faint)]">
              ({MESSAGES.common.you})
            </span>
          ) : null}
        </span>
      ))}
    </div>
  );
}

function MapBand({ sortie }: { sortie: SortieView }) {
  if (!sortie.placeName && !sortie.placeQuery) {
    return null;
  }
  const place = {
    query: sortie.placeQuery || sortie.placeName,
    lat: sortie.placeLat,
    lng: sortie.placeLng,
  };
  return (
    <div className="mt-2">
      <iframe
        title={`Map of ${place.query}`}
        className="so-map"
        loading="lazy"
        referrerPolicy="no-referrer-when-downgrade"
        src={mapEmbedUrl(place)}
      />
      <a
        href={mapLinkUrl(place)}
        target="_blank"
        rel="noreferrer"
        className="mt-2 inline-flex items-center gap-1 text-[12px] text-[var(--so-ink-soft)] underline underline-offset-4 hover:text-[var(--so-ink)]"
      >
        {MESSAGES.share.mapOpen}
      </a>
    </div>
  );
}

function ConflictBand({
  sortie,
  onAcknowledged,
}: {
  sortie: SortieView;
  onAcknowledged: () => void;
}) {
  const active = sortie.conflicts.filter((conflict) => {
    // A conflict only matters if it lands inside the window everyone is
    // considering — otherwise it is just a Tuesday.
    if (!sortie.proposedStart) {
      return true;
    }
    const end = sortie.proposedStart + sortie.durationMinutes * 60 * 1000;
    return conflict.startsAt < end && conflict.endsAt > sortie.proposedStart;
  });
  if (active.length === 0) {
    return null;
  }
  return (
    <section className="mt-10 border-l-2 border-[var(--so-accent)] bg-[var(--so-accent-soft)] px-5 py-4">
      <p className="m-0 flex items-center gap-2 text-[13px] font-medium text-[var(--so-ink)]">
        <CircleAlert size={14} strokeWidth={ICON_STROKE} />
        {MESSAGES.share.conflictsTitle}
      </p>
      <p className="m-0 mt-1 text-[12.5px] text-[var(--so-ink-soft)]">
        {MESSAGES.share.conflictsBody}
      </p>
      <ul className="m-0 mt-3 list-none space-y-1.5 p-0">
        {active.map((conflict) => (
          <li
            key={`${String(conflict.participantId)}-${String(conflict.startsAt)}`}
            className="text-[12.5px] text-[var(--so-ink)]"
          >
            <span className="font-medium">{conflict.name}</span>
            {" "}
            {MESSAGES.share.conflictAt}
            {" "}
            <span className="so-num text-[var(--so-ink-soft)]">
              {formatSpan(conflict.startsAt, conflict.endsAt, sortie.timezone)}
            </span>
          </li>
        ))}
      </ul>
      <button
        type="button"
        onClick={onAcknowledged}
        className="mt-3 text-[11.5px] tracking-[0.06em] text-[var(--so-ink-soft)] underline underline-offset-4 uppercase hover:text-[var(--so-ink)]"
      >
        {MESSAGES.share.acknowledge}
      </button>
    </section>
  );
}

function ScheduledBand({ sortie }: { sortie: SortieView }) {
  const startsAt = sortie.proposedStart ?? 0;
  const endsAt = startsAt + sortie.durationMinutes * 60 * 1000;
  return (
    <section className="mt-10 border-y border-[var(--so-accent)] py-8">
      <p className="so-eyebrow !text-[var(--so-accent)]">
        {MESSAGES.share.scheduled}
      </p>
      <p className="so-display mt-3 text-[clamp(1.6rem,3.6vw,2.4rem)]">
        {formatDayLong(startsAt, sortie.timezone)}
      </p>
      <p className="so-num mt-1 text-[15px] text-[var(--so-ink-soft)]">
        {formatTime(startsAt, sortie.timezone)}
        {" – "}
        {formatTime(endsAt, sortie.timezone)}
      </p>
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <a
          href={calendarTemplateUrl({
            title: sortie.title,
            startsAt,
            endsAt,
            timeZone: sortie.timezone,
            location: sortie.placeName || sortie.placeQuery,
            details: sortie.note,
            guests: [],
          })}
          target="_blank"
          rel="noreferrer"
          className="flex items-center gap-2 border border-[var(--so-line-strong)] px-4 py-2 text-[12.5px] text-[var(--so-ink)] no-underline hover:border-[var(--so-ink)]"
        >
          <GoogleMark size={14} />
          {MESSAGES.share.addToCalendar}
        </a>
        {sortie.eventLink ? (
          <a
            href={sortie.eventLink}
            target="_blank"
            rel="noreferrer"
            className="text-[12.5px] text-[var(--so-ink-soft)] underline underline-offset-4 hover:text-[var(--so-ink)]"
          >
            {MESSAGES.share.openEvent}
          </a>
        ) : null}
      </div>
    </section>
  );
}

function SignInBand({ token }: { token: string }) {
  return (
    <section className="mt-14 border-t border-[var(--so-line)] pt-10">
      <p className="so-display text-[clamp(1.4rem,3vw,2rem)]">
        {MESSAGES.common.signInTitle}
      </p>
      <p className="so-lede mt-2">{MESSAGES.common.signInBody}</p>
      <div className="mt-6">
        <StudioSignInButton callbackURL={`/s/${token}`} />
      </div>
    </section>
  );
}

function Planner({
  sortie,
  calendarConnected,
  onChanged,
}: {
  sortie: SortieView;
  calendarConnected: boolean;
  onChanged: () => void;
}) {
  const me = sortie.participants.find((person) => person.isSelf);
  const [isJoining, setIsJoining] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [pickedStart, setPickedStart] = useState<number | null>(
    sortie.proposedStart,
  );
  const [isConfirming, setIsConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Reading the grid is the page load; a stale read costs the organizer a
  // wrong answer, so a visit quietly refreshes anything older than the TTL.
  useEffect(() => {
    if (!me) {
      return;
    }
    void Effect.runPromise(syncAvailability(sortie.id)).catch(() => {
      /* a failed sync is reported per-participant, not as a page error */
    });
  }, [me, sortie.id]);

  const days = useMemo(() => {
    const start = sortie.horizonStart;
    return Array.from({ length: sortie.horizonDays }, (_, index) => {
      const [year, month, day] = start.split("-").map(Number) as [
        number,
        number,
        number,
      ];
      return new Date(Date.UTC(year, month - 1, day + index))
        .toISOString()
        .slice(0, 10);
    });
  }, [sortie.horizonStart, sortie.horizonDays]);

  const sampleIds = useMemo(
    () =>
      new Set(
        sortie.participants
          .filter((person) => person.availability === "sample")
          .map((person) => person.id),
      ),
    [sortie.participants],
  );
  const unknownIds = useMemo(
    () =>
      new Set(
        sortie.participants
          .filter((person) => person.availability === "unknown")
          .map((person) => person.id),
      ),
    [sortie.participants],
  );

  // Only readable calendars enter the maths. A person who joined without a
  // grant would otherwise count as free in every slot and quietly inflate
  // every cell.
  const people = useMemo(
    () =>
      sortie.participants
        .filter((person) => person.availability !== "unknown")
        .map((person) => {
          const busy = sortie.busy.find(
            (entry) => entry.participantId === person.id,
          );
          return {
            participantId: person.id,
            name: person.name,
            intervals: busy?.intervals ?? [],
          };
        }),
    [sortie.participants, sortie.busy],
  );

  const roster = useMemo(
    () =>
      sortie.participants.map((person) => ({
        id: person.id,
        name: person.name,
        availability: person.availability,
      })),
    [sortie.participants],
  );

  // The cut-off between "past" and "offerable" is read once per mount: a
  // slot that slides into the past while the page is open is not a bug worth
  // a re-render loop.
  const [openedAt] = useState(() => Date.now());
  const grid = useMemo(
    () =>
      buildGrid({
        days,
        timeZone: sortie.timezone,
        people,
        notBefore: openedAt,
      }),
    [days, people, sortie.timezone, openedAt],
  );

  // A day whose every slot is behind us is not "a day with nothing free" —
  // it is a day to leave out. Keeping it drew a pale column that read as a
  // data hole instead of a passed evening.
  const visibleGrid = useMemo(
    () => grid.filter((day) => day.slots.length > 0),
    [grid],
  );

  const requiredIds = useMemo(
    () => people.map((person) => person.participantId),
    [people],
  );

  // With nobody's calendar readable there is no free time to report. A window
  // list computed from zero people would be a fabricated answer: every slot is
  // "free" when there is no data, which is the one claim this app must never
  // make.
  const windows = useMemo(
    () =>
      people.length === 0
        ? []
        : findWindows({
        grid: visibleGrid,
        requiredIds,
        minSlots: Math.max(1, Math.ceil(sortie.durationMinutes / 30)),
      }),
    [visibleGrid, requiredIds, sortie.durationMinutes, people.length],
  );

  function join(): void {
    setIsJoining(true);
    void Effect.runPromise(joinSortie(sortie.shareToken))
      .then(() => {
        onChanged();
      })
      .catch((cause: unknown) => {
        setError(cause instanceof Error ? cause.message : "Could not join.");
      })
      .finally(() => {
        setIsJoining(false);
      });
  }

  function sync(force: boolean): void {
    setIsSyncing(true);
    void Effect.runPromise(syncAvailability(sortie.id, force))
      .then(() => {
        onChanged();
      })
      .catch((cause: unknown) => {
        setError(
          cause instanceof Error ? cause.message : "Calendar read failed.",
        );
      })
      .finally(() => {
        setIsSyncing(false);
      });
  }

  function confirm(): void {
    if (pickedStart === null) {
      return;
    }
    setIsConfirming(true);
    setError(null);
    void Effect.runPromise(scheduleSortie(sortie.shareToken, pickedStart))
      .then(() => {
        onChanged();
      })
      .catch((cause: unknown) => {
        setError(
          cause instanceof Error ? cause.message : "Event creation failed.",
        );
      })
      .finally(() => {
        setIsConfirming(false);
      });
  }

  if (!me) {
    return (
      <section className="mt-14 border-t border-[var(--so-line)] pt-10">
        <p className="so-display text-[clamp(1.4rem,3vw,2rem)]">
          {MESSAGES.share.joinTitle}
        </p>
        <p className="so-lede mt-2">{MESSAGES.share.joinBody}</p>
        <div className="mt-6 flex items-center gap-4">
          <Button
            label={isJoining ? MESSAGES.share.joining : MESSAGES.share.join}
            variant="primary"
            isLoading={isJoining}
            onClick={join}
          />
          <span className="text-[12px] text-[var(--so-ink-faint)]">
            {calendarConnected ? MESSAGES.share.connected : MESSAGES.share.connect}
          </span>
        </div>
      </section>
    );
  }

  const pickedSlots = Math.max(1, Math.ceil(sortie.durationMinutes / 30));

  return (
    <section className="mt-14">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--so-line)] pb-4">
        <div>
          <p className="so-eyebrow">{MESSAGES.share.bestFor}</p>
          <p className="m-0 mt-1 text-[12.5px] text-[var(--so-ink-soft)]">
            {MESSAGES.share.bestHint}
          </p>
        </div>
        <div className="flex items-center gap-4">
          {calendarConnected ? (
            <span className="flex items-center gap-1.5 text-[11.5px] tracking-[0.06em] text-[var(--so-ink-faint)] uppercase">
              <GoogleMark size={12} />
              {MESSAGES.share.connected}
            </span>
          ) : (
            <ConnectCalendarButton
              size="sm"
              callbackURL={`/s/${sortie.shareToken}`}
              onError={setError}
            />
          )}
          <button
            type="button"
            onClick={() => {
              sync(true);
            }}
            className="text-[11.5px] tracking-[0.06em] text-[var(--so-ink-faint)] uppercase transition-colors hover:text-[var(--so-ink)]"
          >
            {isSyncing ? MESSAGES.common.loading : MESSAGES.share.refresh}
          </button>
        </div>
      </div>

      {sampleIds.size > 0 || unknownIds.size > 0 ? (
        <p className="m-0 mt-3 max-w-[62ch] text-[11.5px] leading-relaxed text-[var(--so-ink-faint)]">
          {sampleIds.size > 0 ? MESSAGES.share.demoNote : null}
          {sampleIds.size > 0 && unknownIds.size > 0 ? " " : null}
          {unknownIds.size > 0 ? MESSAGES.share.unknownNote : null}
        </p>
      ) : null}

      <div className="mt-6">
        <AvailabilityGrid
          grid={visibleGrid}
          people={people}
          timezone={sortie.timezone}
          pickedStart={pickedStart}
          pickedSlots={pickedSlots}
          roster={roster}
        />
      </div>

      <div className="mt-10">
        {windows.length === 0 ? (
          <p className="m-0 max-w-[52ch] text-[13px] leading-relaxed text-[var(--so-ink-soft)]">
            {people.length === 0
              ? MESSAGES.share.nothingToShow
              : MESSAGES.share.noWindow}
          </p>
        ) : (
          <ul className="m-0 list-none p-0">
            {windows.map((window) => {
              const isPicked = pickedStart === window.start;
              return (
                <li key={window.start}>
                  <button
                    type="button"
                    onClick={() => {
                      setPickedStart(window.start);
                    }}
                    aria-pressed={isPicked}
                    className={[
                      "so-window",
                      isPicked ? "so-window--picked" : "",
                    ].join(" ")}
                  >
                    <span>
                      <span className="so-window__day block">
                        {formatDayLong(window.start, sortie.timezone)}
                      </span>
                      <span className="so-window__span">
                        {formatTime(window.start, sortie.timezone)}
                        {" – "}
                        {formatTime(window.end, sortie.timezone)}
                        {window.isExact ? null : (
                          <span className="so-window__slack">
                            {"  ·  clear until "}
                            {formatTime(
                              window.start + window.slots * 30 * 60 * 1000,
                              sortie.timezone,
                            )}
                          </span>
                        )}
                      </span>
                    </span>
                    <span className="flex items-center gap-6">
                      <span className="so-window__count">
                        {sortie.durationMinutes}
                        {" min"}
                      </span>
                      <span
                        className={
                          isPicked
                            ? "text-[11.5px] tracking-[0.08em] text-[var(--so-accent)] uppercase"
                            : "text-[11.5px] tracking-[0.08em] text-[var(--so-ink-faint)] uppercase"
                        }
                      >
                        {isPicked ? MESSAGES.share.picked : MESSAGES.share.pickThis}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {error ? (
        <p className="mt-5 border-l-2 border-[var(--color-error)] pl-3 text-[12.5px] text-[var(--so-ink)]">
          {error}
        </p>
      ) : null}

      <div className="mt-10 flex flex-wrap items-center gap-4 border-t border-[var(--so-line)] pt-8">
        <Button
          label={
            isConfirming ? MESSAGES.share.confirming : MESSAGES.share.confirm
          }
          variant="primary"
          size="lg"
          isDisabled={pickedStart === null || isConfirming}
          isLoading={isConfirming}
          onClick={confirm}
        />
        {pickedStart !== null ? (
          <button
            type="button"
            onClick={() => {
              setPickedStart(null);
            }}
            className="text-[12px] text-[var(--so-ink-soft)] underline underline-offset-4"
          >
            {MESSAGES.share.cancelPick}
          </button>
        ) : null}
        {me.role === "guest" ? (
          <button
            type="button"
            onClick={() => {
              void Effect.runPromise(leaveSortie(sortie.id)).then(() => {
                onChanged();
              });
            }}
            className="ml-auto text-[11.5px] text-[var(--so-ink-faint)] underline underline-offset-4 hover:text-[var(--so-ink)]"
          >
            {MESSAGES.share.leave}
          </button>
        ) : null}
      </div>

      <div className="mt-12 flex items-center gap-2 text-[11.5px] text-[var(--so-ink-faint)]">
        <SortiesMark size={16} />
        <Link to="/" className="text-inherit underline underline-offset-4">
          All your sorties
        </Link>
      </div>
    </section>
  );
}
