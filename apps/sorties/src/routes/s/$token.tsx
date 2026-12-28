import type { Plan, SharedSortie } from "../../lib/types";
import { Button } from "@astryxdesign/core/Button";
import { useLocale } from "@astryxdesign/core/i18n";
import { useStudioUser } from "@shikanime-studio/app/auth/client";
import { useKeep } from "@shikanime-studio/app/use-keep";
import { WaitingNote } from "@shikanime-studio/app/waiting-changes";
import {
  PageShell,
  StudioKicker,
  StudioLoading,
} from "@shikanime-studio/design";
import { createFileRoute, notFound } from "@tanstack/react-router";
import { useState } from "react";
import { CallSheet } from "../../components/cast/CallSheet";
import { ConventionPanel } from "../../components/convention/ConventionPanel";
import { DeliveryPanel } from "../../components/delivery/DeliveryPanel";
import { Panel } from "../../components/Panel";
import { Planner } from "../../components/planner/Planner";
import { CopyLink } from "../../components/sortie/CopyLink";
import { JoinControls } from "../../components/sortie/JoinControls";
import { LiveLocations } from "../../components/sortie/LiveLocations";
import { PlaceEditor } from "../../components/sortie/PlaceEditor";
import { StatusBadge } from "../../components/sortie/StatusBadge";
import { StatusControls } from "../../components/sortie/StatusControls";
import { Track } from "../../components/sortie/Track";
import { SortiePath } from "../../components/SortiePath";
import { usePlan } from "../../hooks/usePlan";
import { useWords } from "../../i18n/messages";
import { charactersText, isInviteToken } from "../../lib/cast";
import { isAboutSortie, statusWith } from "../../lib/changes";
import { SITE } from "../../lib/config";
import { formatDuration, formatShootDate } from "../../lib/format";
import { outbox, useChanges } from "../../lib/outbox";
import {
  progressStages,
  shareCalendarUrl,
  shootingInstant,
} from "../../lib/sortie/sharing";
import { mapLinkUrl } from "../../lib/sortie/sortie";
import { getSharedSortie, sharedSortieCopy } from "../../rpc/client";

export const Route = createFileRoute("/s/$token")({
  validateSearch: (search: { invite?: unknown }): { invite?: string } => {
    const invite =
      typeof search.invite === "string" ? search.invite.trim() : "";
    return isInviteToken(invite) ? { invite } : {};
  },
  loader: async ({ params }) => {
    const sortie = await getSharedSortie(params.token);
    if (!sortie) {
      throw notFound();
    }
    return sortie;
  },
  head: ({ loaderData }) => ({
    meta: loaderData
      ? [
          { title: `${loaderData.title} — Sorties` },
          // The link is the key. A search engine must not hand it out.
          { name: "robots", content: "noindex" },
        ]
      : [],
  }),
  component: SharedSortiePage,
});

function SharedSortiePage() {
  const read = Route.useLoaderData();
  const sortie = { ...read, status: statusWith(read, useChanges()) };
  const { invite } = Route.useSearch();
  const t = useWords();
  const token = sortie.shareToken;
  useKeep(sharedSortieCopy(token), read);
  const user = useStudioUser();
  const { plan, isKnown } = usePlan(token);
  // Who they are to this sortie. No one to it, once they are signed out.
  const isStandingKnown = user === null || (user !== undefined && isKnown);
  const standing = plan?.viewer ?? "visitor";
  const isShoot = sortie.kind === "shoot";
  const link =
    standing === "owner" ? <CopyLink url={`${SITE}/s/${token}`} /> : null;
  // Until someone joins, sending the link is what there is to do.
  const isUnsent = sortie.attendees.length === 0;

  return (
    <>
      <SortiePath current={sortie.title} />
      <PageShell>
        <Header plan={plan} sortie={sortie} />
        <WaitingNote
          isAbout={(change) => isAboutSortie(change, sortie)}
          outbox={outbox}
        />
        {isUnsent ? link : null}
        {isShoot ? <Progress sortie={sortie} /> : null}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.6fr_1fr] lg:items-start">
          <div className="flex flex-col gap-6">
            {sortie.description ? (
              <Panel label={t("detail.brief")}>
                <p className="whitespace-pre-wrap">{sortie.description}</p>
              </Panel>
            ) : null}
            {plan ? <Planner plan={plan} token={token} /> : null}
            {sortie.convention ? (
              <ConventionPanel slug={sortie.convention} />
            ) : null}
            {isShoot ? <Gallery sortie={sortie} /> : null}
            {standing !== "visitor" ? (
              <DeliveryPanel sortieId={sortie.id} token={token} />
            ) : null}
          </div>
          <div className="flex flex-col gap-6">
            <Panel label={isShoot ? t("people.cast") : t("people.title")}>
              {isShoot ? (
                <CallSheet cast={sortie.cast} joined={sortie.attendees} />
              ) : (
                <dl className="studio-readout">
                  <div>
                    <dt>{t("people.organiser")}</dt>
                    <dd>{sortie.photographerName}</dd>
                  </div>
                  {sortie.attendees.map((name) => (
                    <div key={name}>
                      <dt>{t("people.joined")}</dt>
                      <dd>{name}</dd>
                    </div>
                  ))}
                </dl>
              )}
              {isStandingKnown ? (
                <JoinControls
                  invite={invite}
                  isSignedIn={user !== null}
                  standing={standing}
                  token={token}
                />
              ) : (
                <StudioLoading />
              )}
            </Panel>
            {isUnsent ? null : link}
            {standing === "owner" && !isShoot ? (
              <StatusControls
                id={sortie.id}
                isDated={sortie.shootingDate !== null}
                kind={sortie.kind}
                status={sortie.status}
              />
            ) : null}
            <LiveLocations
              canShare={standing !== "visitor"}
              myName={user?.name ?? null}
              token={token}
            />
          </div>
        </div>
        <p className="studio-label">{t("sortie.privateNote")}</p>
      </PageShell>
    </>
  );
}

function Header({ sortie, plan }: { sortie: SharedSortie; plan: Plan | null }) {
  const t = useWords();
  const lang = useLocale();
  const [isPlacing, setIsPlacing] = useState(false);
  const place =
    sortie.locationLat !== null && sortie.locationLng !== null
      ? `${String(sortie.locationLat)},${String(sortie.locationLng)}`
      : sortie.locationQuery;
  const calendarUrl = sortie.shootingDate
    ? shareCalendarUrl({
        title: sortie.title,
        details: sortie.description || sortie.characterName,
        location: sortie.locationName || sortie.locationQuery,
        shootingDate: sortie.shootingDate,
        timeZone: sortie.timezone,
        durationMinutes: sortie.durationMinutes,
        invitees: plan?.viewer === "owner" ? plan.guests : [],
        url: `${SITE}/s/${sortie.shareToken}`,
      })
    : null;
  const by =
    sortie.kind === "outing"
      ? t("sortie.byOuting", { name: sortie.photographerName })
      : sortie.photographerName === sortie.clientName
        ? t("sortie.bySelf", { photographer: sortie.photographerName })
        : t("sortie.byShoot", {
            photographer: sortie.photographerName,
            client: sortie.clientName,
          });
  const character = charactersText(sortie.characters) || sortie.characterName;

  return (
    <header className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <StudioKicker>{t(`kind.${sortie.kind}`)}</StudioKicker>
        <StatusBadge kind={sortie.kind} status={sortie.status} />
      </div>
      <div className="flex flex-col gap-2">
        <h1 className="studio-title">{sortie.title}</h1>
        <p className="text-secondary">{by}</p>
      </div>
      <dl className="studio-readout max-w-2xl">
        <div>
          <dt>{t("sortie.when")}</dt>
          <dd>
            {sortie.shootingDate
              ? formatShootDate(sortie.shootingDate, lang, "long")
              : sortie.windowStart
                ? t("home.lookingForDate")
                : t("home.dateTbd")}
          </dd>
        </div>
        {sortie.shootingDate?.includes("T") || sortie.windowStart ? (
          <div>
            <dt>{t("sortie.lasts")}</dt>
            <dd>{formatDuration(sortie.durationMinutes, lang)}</dd>
          </div>
        ) : null}
        <div>
          <dt>{t("sortie.where")}</dt>
          <dd>{sortie.locationName || t("detail.locationTbd")}</dd>
        </div>
        {character ? (
          <div>
            <dt>{t("sortie.character")}</dt>
            <dd>{character}</dd>
          </div>
        ) : null}
      </dl>
      <div className="flex flex-wrap gap-2">
        {plan?.viewer === "owner" && !isPlacing ? (
          <Button
            label={t(sortie.locationName ? "place.change" : "place.add")}
            onClick={() => {
              setIsPlacing(true);
            }}
            size="sm"
            variant="secondary"
          />
        ) : null}
        {place ? (
          <Button
            href={mapLinkUrl(place)}
            label={t("detail.openMaps")}
            rel="noopener noreferrer"
            size="sm"
            target="_blank"
            variant="secondary"
          />
        ) : null}
        {calendarUrl ? (
          <>
            <Button
              href={calendarUrl}
              label={t("detail.addToCalendar")}
              rel="noopener noreferrer"
              size="sm"
              target="_blank"
              variant="secondary"
            />
            <Button
              href={`/api/share/${sortie.shareToken}/calendar`}
              label={t("sortie.ics")}
              size="sm"
              variant="ghost"
            />
          </>
        ) : null}
        {sortie.kind === "shoot" && plan && plan.viewer !== "visitor" ? (
          <Button
            href={`/sorties/${String(sortie.id)}`}
            label={t("sortie.open")}
            size="sm"
            variant="ghost"
          />
        ) : null}
      </div>
      {isPlacing ? (
        <PlaceEditor
          initial={{
            text: sortie.locationName,
            place: sortie.locationName
              ? {
                  label: sortie.locationName,
                  lat: sortie.locationLat,
                  lon: sortie.locationLng,
                }
              : null,
          }}
          onDone={() => {
            setIsPlacing(false);
          }}
          token={sortie.shareToken}
        />
      ) : null}
    </header>
  );
}

function Progress({ sortie }: { sortie: SharedSortie }) {
  const t = useWords();
  const stages = progressStages({
    status: sortie.status,
    shootingDate: sortie.shootingDate,
    shootingInstant: sortie.shootingDate
      ? shootingInstant(sortie.shootingDate, sortie.timezone)
      : null,
    photoCount: sortie.photos.length,
  });
  return (
    <Track
      label={t("detail.progress")}
      steps={stages.map((stage) => ({
        ...stage,
        label: t(`stage.${stage.key}`),
      }))}
    />
  );
}

function Gallery({ sortie }: { sortie: SharedSortie }) {
  const t = useWords();
  return (
    <Panel
      aside={<span className="studio-label">{sortie.photos.length}</span>}
      label={t("detail.photos")}
    >
      {sortie.photos.length === 0 ? (
        <p className="text-secondary text-sm">{t("detail.noPhotos")}</p>
      ) : (
        <div className="grid grid-cols-2 gap-px sm:grid-cols-3">
          {sortie.photos.map((photo) => {
            const src = `/api/share/${sortie.shareToken}/photos/${String(photo.id)}`;
            return (
              <a
                href={src}
                key={photo.id}
                rel="noopener noreferrer"
                target="_blank"
              >
                <img
                  alt={t("detail.photoAlt", { id: String(photo.id) })}
                  className="aspect-[4/5] w-full object-cover"
                  loading="lazy"
                  src={src}
                />
              </a>
            );
          })}
        </div>
      )}
    </Panel>
  );
}
