import type { SharedCommissionType } from "../../rpc/contract";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { createFileRoute, Link, notFound, useRouter } from "@tanstack/react-router";
import { isFailure, isInitial } from "effect/reactivity/AsyncResult";
import { useEffect, useRef, useState } from "react";
import {
  CalendarIcon,
  Camera,
  Check,
  Clock,
  Images,
  MapPin,
  Users,
} from "../../components/icons";
import { sessionAtom } from "../../lib/atoms";
import { authClient } from "../../lib/auth-client";
import { isInviteToken, ROLE_LABELS } from "../../lib/cast";
import { SITE } from "../../lib/config";
import { shareLive } from "../../lib/live";
import {
  formatShootingDate,
  progressStages,
  shareCalendarUrl,
  shootingInstant,
} from "../../lib/sharing";
import { Client, getSharedCommission } from "../../rpc/client";

export const Route = createFileRoute("/s/$token")({
  validateSearch: (search: { invite?: unknown }): { invite?: string } => {
    const invite =
      typeof search.invite === "string" ? search.invite.trim() : "";
    return isInviteToken(invite) ? { invite } : {};
  },
  loader: async ({ params }) => {
    const recap = await getSharedCommission(params.token);
    if (!recap) {
      throw notFound();
    }
    return recap;
  },
  component: SharedShootPage,
});

const STAGE_STYLES: Record<string, string> = {
  done: "bg-[var(--color-accent)] text-[var(--color-on-accent)]",
  current: "bg-[var(--studio-sun)] text-black",
  upcoming:
    "bg-[var(--color-background-muted)] text-[var(--color-text-secondary)]",
};

function SharedShootPage() {
  const recap = Route.useLoaderData();
  const stages = progressStages({
    status: recap.status,
    shootingDate: recap.shootingDate,
    shootingInstant: recap.shootingDate
      ? shootingInstant(recap.shootingDate, recap.timezone)
      : null,
    photoCount: recap.photos.length,
  });
  const shareUrl = `${SITE}/s/${recap.shareToken}`;
  const mapQuery =
    recap.locationLat !== null && recap.locationLng !== null
      ? `${String(recap.locationLat)},${String(recap.locationLng)}`
      : recap.locationQuery;
  const calendarUrl = recap.shootingDate
    ? shareCalendarUrl({
        title: recap.title,
        details: recap.description || recap.characterName,
        location: recap.locationName || recap.locationQuery,
        shootingDate: recap.shootingDate,
        timeZone: recap.timezone,
        invitees: [],
        url: shareUrl,
      })
    : null;

  return (
    <div className="studio-shell max-w-3xl py-10 md:py-14">
      <header className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-4">
          <span className="hk-eyebrow">Shooting recap</span>
          <Link className="text-secondary text-[12px] hover:underline" to="/">
            hikari.shikanime.studio
          </Link>
        </div>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <h1 className="hk-display text-[clamp(2rem,5vw,3rem)]">
              {recap.title}
            </h1>
            <p className="text-secondary mt-2 text-[13px]">
              A shoot with {recap.photographerName} · prepared for{" "}
              {recap.clientName}
            </p>
          </div>
          <StatusPill status={recap.status} />
        </div>
        <div className="text-secondary flex flex-wrap items-center gap-x-5 gap-y-2 text-[12.5px]">
          <span className="flex items-center gap-1.5">
            <CalendarIcon size={14} />
            {formatShootingDate(recap.shootingDate, recap.timezone)}
          </span>
          {recap.locationName ? (
            <span className="flex items-center gap-1.5">
              <MapPin size={14} />
              {recap.locationQuery ? (
                <a
                  className="hover:underline"
                  href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapQuery)}`}
                  rel="noopener noreferrer"
                  target="_blank"
                >
                  {recap.locationName}
                </a>
              ) : (
                recap.locationName
              )}
            </span>
          ) : null}
          {recap.characterName ? (
            <span className="flex items-center gap-1.5">
              <Camera size={14} />
              {recap.characterName}
            </span>
          ) : null}
        </div>
      </header>

      <div className="mt-8 grid gap-5 lg:grid-cols-[1.35fr_1fr] lg:items-start">
        <Card padding={6}>
          <div className="flex items-center justify-between gap-3">
            <p className="hk-eyebrow">Progress</p>
            <span className="text-secondary text-[11px]">
              {stages.filter((stage) => stage.state === "done").length} of{" "}
              {stages.length}
            </span>
          </div>
          <ol className="mt-5 flex flex-col">
            {stages.map((stage, index) => (
              <li key={stage.key} className="flex gap-3.5">
                <div className="flex flex-col items-center">
                  <span
                    className={`flex size-6 shrink-0 items-center justify-center text-[11px] font-bold ${STAGE_STYLES[stage.state]}`}
                  >
                    {stage.state === "done" ? <Check size={12} /> : index + 1}
                  </span>
                  {index < stages.length - 1 ? (
                    <span
                      className="my-1 w-px grow"
                      style={{ background: "var(--color-border)" }}
                    />
                  ) : null}
                </div>
                <div className="pb-5">
                  <p
                    className={
                      stage.state === "upcoming"
                        ? "text-secondary text-[13px] font-semibold"
                        : "text-primary text-[13px] font-semibold"
                    }
                  >
                    {stage.label}
                  </p>
                  <p className="text-secondary mt-0.5 text-[12px] leading-snug">
                    {stage.detail}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </Card>

        <div className="flex flex-col gap-5">
          <Card padding={6}>
            <p className="hk-eyebrow">When and where</p>
            <p className="text-primary mt-3 flex items-center gap-2 text-[13px] font-medium">
              <Clock size={14} />
              {formatShootingDate(recap.shootingDate, recap.timezone)}
            </p>
            <p className="text-secondary mt-2 flex items-start gap-2 text-[12.5px]">
              <MapPin className="mt-0.5" size={14} />
              {recap.locationName || "Location to be confirmed"}
            </p>
            {calendarUrl ? (
              <div className="mt-4 flex flex-col gap-2">
                <Button
                  href={calendarUrl}
                  icon={<CalendarIcon />}
                  label="Add to Google Calendar"
                  rel="noopener noreferrer"
                  size="sm"
                  target="_blank"
                  variant="secondary"
                  width="100%"
                />
                <Button
                  href={`/api/share/${recap.shareToken}/calendar`}
                  icon={<CalendarIcon />}
                  label="Download .ics"
                  size="sm"
                  variant="ghost"
                  width="100%"
                />
              </div>
            ) : null}
          </Card>

          <LocationSharingCard recap={recap} />

          <Card padding={6}>
            <p className="hk-eyebrow">Cast</p>
            {recap.cast.length > 0 ? (
              <ul className="mt-3 flex flex-col gap-2.5">
                {recap.cast.map((member) => (
                  <PersonRow
                    email=""
                    key={String(member.id)}
                    label={`${member.name} · ${ROLE_LABELS[member.role].toLowerCase()}`}
                  />
                ))}
              </ul>
            ) : (
              <p className="text-secondary mt-3 flex items-center gap-1.5 text-[11.5px]">
                <Users size={13} /> The call sheet is still empty.
              </p>
            )}
            {recap.characters.length > 0 ? (
              <p className="text-secondary mt-3 text-[11.5px]">
                Shooting{" "}
                {recap.characters
                  .map((character) =>
                    character.series
                      ? `${character.name} (${character.series})`
                      : character.name,
                  )
                  .join(", ")}
              </p>
            ) : null}
            <JoinControls recap={recap} />
          </Card>
        </div>
      </div>

      <section className="mt-8">
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="hk-eyebrow">Gallery</p>
            <p className="text-secondary mt-1 text-[12.5px]">
              Previews appear here as the selection is processed.
            </p>
          </div>
          <span className="text-secondary flex items-center gap-1.5 text-[11.5px]">
            <Images size={13} /> {recap.photos.length} photos
          </span>
        </div>
        {recap.photos.length === 0 ? (
          <Card className="mt-4" padding={8}>
            <div className="flex flex-col items-center gap-2 text-center">
              <Camera className="text-secondary" size={22} />
              <p className="text-primary text-[13px] font-semibold">
                The gallery is still empty
              </p>
              <p className="text-secondary max-w-sm text-[12px]">
                Uploads land here automatically and stay private to anyone
                without this link.
              </p>
            </div>
          </Card>
        ) : (
          <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {recap.photos.map((photo) => (
              <a
                className="group block overflow-hidden"
                href={`/api/share/${recap.shareToken}/photos/${String(photo.id)}`}
                key={photo.id}
                rel="noopener noreferrer"
                target="_blank"
              >
                <img
                  alt={`Shoot preview ${String(photo.id)}`}
                  className="aspect-[4/5] w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                  loading="lazy"
                  src={`/api/share/${recap.shareToken}/photos/${String(photo.id)}`}
                />
              </a>
            ))}
          </div>
        )}
      </section>

      <footer className="text-secondary mt-10 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--color-border)] pt-5 text-[11.5px]">
        <span>Shared with a private link. No account needed to read it.</span>
        <span>Hikari · Shikanime Studio</span>
      </footer>
    </div>
  );
}

function PersonRow({ label, email }: { label: string; email: string }) {
  return (
    <li className="flex items-center gap-2.5">
      <span
        className="text-secondary flex size-7 shrink-0 items-center justify-center text-[10px] font-bold"
        style={{ background: "var(--color-background-muted)" }}
      >
        {label.slice(0, 1).toUpperCase()}
      </span>
      <span className="flex min-w-0 flex-col">
        <span className="text-primary truncate text-[12.5px] font-medium">
          {label}
        </span>
        {email && label !== email ? (
          <span className="text-secondary truncate text-[11px]">{email}</span>
        ) : null}
      </span>
    </li>
  );
}

function StatusPill({ status }: { status: string }) {
  const label = status.charAt(0).toUpperCase() + status.slice(1);
  return (
    <span className="hk-eyebrow border border-[var(--color-border)] px-3 py-1.5 text-[10px]">
      {label}
    </span>
  );
}

function JoinControls({ recap }: { recap: SharedCommissionType }) {
  const joinByInvite = useAtomSet(Client.mutation("joinByInvite"), {
    mode: "promise",
  });
  const joinSharedCommission = useAtomSet(
    Client.mutation("joinSharedCommission"),
    { mode: "promise" },
  );
  const router = useRouter();
  const { invite } = Route.useSearch();
  const session = useAtomValue(sessionAtom);
  const user = isInitial(session) || isFailure(session) ? null : session.value;
  const joined = user
    ? recap.attendees.some((attendee) => attendee.userId === user.id)
    : false;
  const [joining, setJoining] = useState(false);
  const [failed, setFailed] = useState(false);

  // An invite still has to be redeemable after a plain "Join the shoot":
  // that join only writes an attendee row, never a cast row.
  if (joined && !invite) {
    return (
      <p className="text-secondary mt-4 flex items-center gap-1.5 text-[12px]">
        <Check size={13} /> You are on the crew list.
      </p>
    );
  }
  const returnTo = invite
    ? `/s/${recap.shareToken}?invite=${invite}`
    : `/s/${recap.shareToken}`;
  if (!user) {
    return (
      <div className="mt-4 flex flex-col gap-2">
        <p className="text-secondary text-[12px]">
          {invite
            ? "This link adds you to the cast. Sign in with your studio account to accept it."
            : "Invited to this shoot? Sign in first, then join with the link you were sent."}
        </p>
        <Button
          clickAction={() => {
            void authClient.signIn.social({
              provider: "accounts",
              callbackURL: returnTo,
            });
          }}
          label={invite ? "Sign in to accept" : "Sign in to join"}
          size="sm"
          variant="secondary"
        />
      </div>
    );
  }
  return (
    <div className="mt-4 flex flex-col gap-2">
      {joined ? (
        <p className="text-secondary text-[12px]">
          You are already on the crew list — accepting adds your role to the
          call sheet.
        </p>
      ) : null}
      <Button
        isDisabled={joining}
        label={
          joining
            ? "Joining…"
            : failed
              ? "Try again"
              : invite
                ? "Accept invitation"
                : "Join the shoot"
        }
        onClick={() => {
          setJoining(true);
          setFailed(false);
          const request = invite
            ? joinByInvite({
                payload: { shareToken: recap.shareToken, inviteToken: invite },
              })
            : joinSharedCommission({ payload: { token: recap.shareToken } });
          void request
            .then(async () => {
              await router.navigate({
                to: "/s/$token",
                params: { token: recap.shareToken },
                search: {},
              });
              await router.invalidate();
              setJoining(false);
            })
            .catch(() => {
              setJoining(false);
              setFailed(true);
            });
        }}
        size="sm"
        variant="primary"
      />
      {failed ? (
        <p className="text-secondary/70 text-[11px]">
          {invite
            ? "This invitation is no longer valid — ask for a new link."
            : "Could not join. Try again in a moment."}
        </p>
      ) : null}
    </div>
  );
}

interface SharedLocation {
  name: string;
  lat: number;
  lng: number;
  accuracy: number | null;
  updatedAt: string;
}

function timeAgo(iso: string): string {
  const seconds = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (seconds < 60) return "just now";
  if (seconds < 3600) return `${Math.floor(seconds / 60)} min ago`;
  return `${Math.floor(seconds / 3600)} h ago`;
}

/** On-shoot location sharing: opt-in, visible to everyone with the link. */
function LocationSharingCard({ recap }: { recap: SharedCommissionType }) {
  const session = useAtomValue(sessionAtom);
  const user = isInitial(session) || isFailure(session) ? null : session.value;
  const [sharing, setSharing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [locations, setLocations] = useState<SharedLocation[] | null>(null);
  const endRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    let cancelled = false;
    const load = () => {
      fetch(`/api/share/${recap.shareToken}/location`)
        .then(async (response) =>
          response.ok
            ? ((await response.json()) as { locations: SharedLocation[] })
            : { locations: [] },
        )
        .then((body) => {
          if (!cancelled) setLocations(body.locations);
        })
        .catch(() => {});
    };
    load();
    const timer = setInterval(load, 30_000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [recap.shareToken]);

  // Going to another page and closing this one both end it.
  useEffect(() => {
    const end = () => {
      endRef.current?.();
      endRef.current = null;
      setSharing(false);
    };
    window.addEventListener("pagehide", end);
    return () => {
      window.removeEventListener("pagehide", end);
      end();
    };
  }, [recap.shareToken]);

  function start() {
    if (!("geolocation" in navigator)) {
      setError("This browser cannot share a location.");
      return;
    }
    setError(null);
    endRef.current = shareLive({
      geolocation: navigator.geolocation,
      send: async (position) => {
        const response = await fetch(
          `/api/share/${recap.shareToken}/location`,
          {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify(position),
          },
        );
        if (!response.ok) throw new Error(String(response.status));
      },
      clear: async () => {
        const address = `/api/share/${recap.shareToken}/location`;
        // A fetch dies with the page. If the beacon is lost too, the position
        // goes when it is no longer sent.
        if (navigator.sendBeacon(address, JSON.stringify({ stop: true }))) {
          return;
        }
        await fetch(address, { method: "DELETE", keepalive: true });
      },
      onError: (reason) => {
        setError(
          reason === "denied"
            ? "Location permission denied."
            : "Could not upload the position.",
        );
        if (reason === "denied") forget();
      },
    });
    setSharing(true);
  }

  function forget() {
    endRef.current = null;
    setSharing(false);
    setLocations(
      (current) => current?.filter((item) => item.name !== user?.name) ?? [],
    );
  }

  function stop() {
    endRef.current?.();
    forget();
  }

  return (
    <Card padding={6}>
      <div className="flex items-center justify-between gap-3">
        <p className="hk-eyebrow">Location sharing</p>
        {sharing ? (
          <span className="text-secondary flex items-center gap-1.5 text-[11px]">
            <span
              className="size-1.5 animate-pulse rounded-full"
              style={{ background: "var(--color-accent)" }}
            />
            Live
          </span>
        ) : null}
      </div>

      {recap.attendees.some(
        (attendee) => user && attendee.userId === user.id,
      ) ? (
        <div className="mt-3 flex flex-col gap-2">
          <Button
            isDisabled={sharing}
            label={sharing ? "Sharing…" : "Share my location"}
            onClick={() => {
              start();
            }}
            size="sm"
            variant={sharing ? "ghost" : "secondary"}
          />
          {sharing ? (
            <Button
              label="Stop sharing"
              onClick={() => {
                stop();
              }}
              size="sm"
              variant="ghost"
            />
          ) : null}
          {error ? <p className="text-secondary text-[11px]">{error}</p> : null}
        </div>
      ) : user ? null : (
        <p className="text-secondary mt-3 text-[11.5px]">
          Crew members can share a live position here on shoot day, after
          joining.
        </p>
      )}

      {locations && locations.length > 0 ? (
        <ul className="mt-4 flex flex-col gap-2">
          {locations.map((item) => (
            <li className="flex items-center gap-2.5" key={item.name}>
              <MapPin size={13} className="text-secondary shrink-0" />
              <span className="text-primary min-w-0 flex-1 truncate text-[12.5px]">
                {item.name}
                <span className="text-secondary">
                  {" "}
                  · {timeAgo(item.updatedAt)}
                </span>
              </span>
              <a
                className="text-secondary hover:text-primary text-[11px] underline"
                href={`https://www.google.com/maps?q=${item.lat},${item.lng}`}
                rel="noopener noreferrer"
                target="_blank"
              >
                map
              </a>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-secondary mt-3 text-[11px]">
          No one is sharing a position yet.
        </p>
      )}
    </Card>
  );
}
