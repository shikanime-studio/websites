import type { SortieDetail } from "../../lib/types";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { FileInput } from "@astryxdesign/core/FileInput";
import { useLocale } from "@astryxdesign/core/i18n";
import { useToast } from "@astryxdesign/core/Toast";
import { useAtomRefresh, useAtomSuspense } from "@effect/atom-react";
import { useStudioUser } from "@shikanime-studio/app/auth/client";
import { useOnlineOnly } from "@shikanime-studio/app/use-online-only";
import { WaitingNote } from "@shikanime-studio/app/waiting-changes";
import {
  PageShell,
  StudioKicker,
  StudioLoading,
  StudioPageLoading,
} from "@shikanime-studio/design";
import { createFileRoute, Navigate } from "@tanstack/react-router";
import { Cause, Effect, Exit } from "effect";
import { isFailure } from "effect/reactivity/AsyncResult";
import { Suspense, useState } from "react";
import { CallSheet } from "../../components/cast/CallSheet";
import { InvitePanel } from "../../components/cast/InvitePanel";
import { ConventionPanel } from "../../components/convention/ConventionPanel";
import { DeliveryPanel } from "../../components/delivery/DeliveryPanel";
import { Panel } from "../../components/Panel";
import { Planner } from "../../components/planner/Planner";
import { SignInButton } from "../../components/SignInButton";
import { CopyLink } from "../../components/sortie/CopyLink";
import { StatusBadge } from "../../components/sortie/StatusBadge";
import { StatusControls } from "../../components/sortie/StatusControls";
import { Track } from "../../components/sortie/Track";
import { SortiePath } from "../../components/SortiePath";
import { usePlan } from "../../hooks/usePlan";
import { useWords } from "../../i18n/messages";
import { sortieAtom, sortiesAtom } from "../../lib/atoms";
import { charactersText } from "../../lib/cast";
import { isAboutSortie, statusWith } from "../../lib/changes";
import { SITE } from "../../lib/config";
import { formatShootDate, formatTimestamp } from "../../lib/format";
import { outbox, useChanges } from "../../lib/outbox";
import { parseInvitees, shareCalendarUrl } from "../../lib/sortie/sharing";
import {
  mapEmbedUrl,
  mapLinkUrl,
  SORTIE_STATUSES,
  statusKey,
} from "../../lib/sortie/sortie";
import { uploadSortiePhoto } from "../../rpc/client";
import { ApiError } from "../../rpc/contract";

export const Route = createFileRoute("/sorties/$id")({
  component: ShootPage,
});

function ShootPage() {
  const { id } = Route.useParams();
  const user = useStudioUser();
  const t = useWords();
  if (user === undefined) return <StudioPageLoading />;
  if (user === null) {
    return (
      <PageShell>
        <EmptyState
          actions={<SignInButton callbackURL={`/sorties/${id}`} size="md" />}
          headingLevel={1}
          title={t("detail.signInToView")}
        />
      </PageShell>
    );
  }
  return (
    <Suspense
      fallback={
        <>
          <SortiePath />
          <StudioPageLoading />
        </>
      }
    >
      <LoadedShoot id={id} />
    </Suspense>
  );
}

function LoadedShoot({ id }: { id: string }) {
  const t = useWords();
  const refresh = useAtomRefresh(sortieAtom(id));
  const result = useAtomSuspense(sortieAtom(id), { includeFailure: true });
  const changes = useChanges();
  if (isFailure(result)) {
    return (
      <>
        <SortiePath />
        <PageShell>
          <EmptyState
            actions={
              <Button
                label={t("home.retry")}
                onClick={refresh}
                variant="secondary"
              />
            }
            description={t("detail.notFoundBody")}
            headingLevel={1}
            title={t("detail.errorTitle")}
          />
        </PageShell>
      </>
    );
  }
  const sortie = result.value;
  // An outing has a single page, the one that everyone sees.
  return sortie.kind === "outing" ? (
    <Navigate
      params={{ token: sortie.shareToken }}
      replace
      search={{}}
      to="/s/$token"
    />
  ) : (
    <Shoot sortie={{ ...sortie, status: statusWith(sortie, changes) }} />
  );
}

function Shoot({ sortie }: { sortie: SortieDetail }) {
  const t = useWords();
  const lang = useLocale();
  const token = sortie.shareToken;
  const { plan, isKnown } = usePlan(token);
  // Choosing the date in the planner changes the plan before this shoot.
  const shootingDate = plan?.shootingDate ?? sortie.shootingDate;
  const invitees = parseInvitees(sortie.invitees);
  const shareUrl = `${SITE}/s/${token}`;
  const calendarUrl = shootingDate
    ? shareCalendarUrl({
        title: sortie.title,
        details: sortie.description || sortie.characterName,
        location: sortie.locationName || sortie.locationQuery,
        shootingDate,
        timeZone: sortie.timezone,
        durationMinutes: sortie.durationMinutes,
        invitees,
        url: shareUrl,
      })
    : null;
  const stage = SORTIE_STATUSES.indexOf(sortie.status);

  return (
    <>
      <SortiePath current={sortie.title} />
      <PageShell>
        <header className="flex flex-col gap-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <StudioKicker>{t("kind.shoot")}</StudioKicker>
            <StatusBadge kind="shoot" status={sortie.status} />
          </div>
          <h1 className="studio-title">{sortie.title}</h1>
          <dl className="studio-readout max-w-2xl">
            <div>
              <dt>{t("sortie.when")}</dt>
              <dd>
                {shootingDate
                  ? formatShootDate(shootingDate, lang, "long")
                  : t("home.dateTbd")}
              </dd>
            </div>
            <div>
              <dt>{t("sortie.where")}</dt>
              <dd>{sortie.locationName || t("detail.locationTbd")}</dd>
            </div>
            <div>
              <dt>{t("sortie.character")}</dt>
              <dd>
                {charactersText(sortie.characters) ||
                  sortie.characterName ||
                  t("detail.characterTbd")}
              </dd>
            </div>
          </dl>
          <div className="flex flex-wrap gap-2">
            {sortie.locationQuery ? (
              <Button
                href={mapLinkUrl(sortie.locationQuery)}
                label={t("detail.openMaps")}
                rel="noopener noreferrer"
                size="sm"
                target="_blank"
                variant="secondary"
              />
            ) : null}
            {calendarUrl ? (
              <Button
                href={calendarUrl}
                label={t("detail.addToCalendar")}
                rel="noopener noreferrer"
                size="sm"
                target="_blank"
                variant="secondary"
              />
            ) : null}
          </div>
        </header>
        <WaitingNote
          isAbout={(change) => isAboutSortie(change, sortie)}
          outbox={outbox}
        />

        <Track
          label={t("detail.progress")}
          steps={SORTIE_STATUSES.map((status, index) => ({
            key: status,
            label: t(statusKey("shoot", status)),
            state:
              index < stage || sortie.status === "delivered"
                ? "done"
                : index === stage
                  ? "current"
                  : "upcoming",
          }))}
        />

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.6fr_1fr] lg:items-start">
          <div className="flex flex-col gap-6">
            {sortie.description ? (
              <Panel label={t("detail.brief")}>
                <p className="whitespace-pre-wrap">{sortie.description}</p>
              </Panel>
            ) : null}
            {plan ? <Planner plan={plan} token={token} /> : null}
            {isKnown ? null : <StudioLoading />}
            {sortie.convention ? (
              <ConventionPanel slug={sortie.convention} />
            ) : null}
            <Photos sortie={sortie} />
            <DeliveryPanel sortieId={sortie.id} token={token} />
            {sortie.isOwner ? (
              <Panel label={t("detail.invites")}>
                <InvitePanel
                  invites={sortie.invites}
                  shareToken={token}
                  sortieId={sortie.id}
                />
              </Panel>
            ) : null}
          </div>
          <div className="flex flex-col gap-6">
            {sortie.isPhotographer ? (
              <StatusControls
                id={sortie.id}
                isDated={sortie.shootingDate !== null}
                kind="shoot"
                status={sortie.status}
              />
            ) : (
              <Panel label={t("detail.nextStep")}>
                <p className="text-secondary text-sm">
                  {t("status.waitForPhotographer")}
                </p>
              </Panel>
            )}
            <Panel label={t("people.cast")}>
              <CallSheet
                cast={sortie.cast}
                joined={sortie.attendees.map((attendee) => attendee.name)}
              />
              {invitees.length > 0 ? (
                <>
                  <h3 className="studio-label">{t("people.guests")}</h3>
                  <ul className="flex flex-col gap-1 text-sm">
                    {invitees.map((invitee) => (
                      <li className="truncate" key={invitee.email}>
                        {invitee.name || invitee.email}
                      </li>
                    ))}
                  </ul>
                </>
              ) : null}
            </Panel>
            <CopyLink url={shareUrl} />
            {sortie.locationQuery ? (
              <Panel label={t("detail.location")}>
                <iframe
                  className="border-border h-52 w-full border"
                  loading="lazy"
                  src={mapEmbedUrl(sortie.locationQuery)}
                  title={t("detail.location")}
                />
              </Panel>
            ) : null}
          </div>
        </div>
      </PageShell>
    </>
  );
}

function Photos({ sortie }: { sortie: SortieDetail }) {
  const t = useWords();
  const lang = useLocale();
  const toast = useToast();
  const [isBusy, setIsBusy] = useState(false);
  const onlineOnly = useOnlineOnly();
  const refreshSortie = useAtomRefresh(sortieAtom(String(sortie.id)));
  const refreshSorties = useAtomRefresh(sortiesAtom);

  async function upload(input: File | File[] | null) {
    const files = [input ?? []].flat();
    if (files.length === 0) return;
    setIsBusy(true);
    const exit = await Effect.runPromiseExit(
      Effect.forEach(files, (file) => uploadSortiePhoto(sortie.id, file), {
        discard: true,
      }),
    );
    setIsBusy(false);
    // Those before the one that failed are there.
    refreshSortie();
    refreshSorties();
    if (Exit.isFailure(exit)) {
      const error = Cause.squash(exit.cause);
      toast({
        body:
          error instanceof ApiError && error.message
            ? error.message
            : t("detail.uploadFailed"),
        type: "error",
      });
      return;
    }
    toast({ body: t("detail.uploaded"), type: "info" });
  }

  return (
    <Panel
      aside={<span className="studio-label">{sortie.photos.length}</span>}
      label={t("detail.photos")}
    >
      {sortie.deliveryReadyAt ? (
        <Banner status="success" title={t("detail.deliveryReady")} />
      ) : null}
      {sortie.photos.length === 0 ? (
        <p className="text-secondary text-sm">{t("detail.noPhotos")}</p>
      ) : (
        <div className="grid grid-cols-2 gap-px sm:grid-cols-3">
          {sortie.photos.map((photo) => (
            <figure key={photo.id}>
              <img
                alt={t("detail.photoAlt", { id: String(photo.id) })}
                className="aspect-square w-full object-cover"
                loading="lazy"
                src={`/api/sorties/${String(sortie.id)}/photos/${String(photo.id)}`}
              />
              <figcaption className="text-secondary py-1.5 text-xs">
                {formatTimestamp(photo.createdAt, lang)}
              </figcaption>
            </figure>
          ))}
        </div>
      )}
      {sortie.isPhotographer ? (
        <FileInput
          accept="image/jpeg,image/png,image/webp,image/avif"
          changeAction={upload}
          description={onlineOnly.tooltip ?? t("detail.uploadHint")}
          isDisabled={isBusy || onlineOnly.isDisabled === true}
          isLoading={isBusy}
          isMultiple
          label={t("detail.uploadCta")}
          mode="dropzone"
          onChange={() => {}}
          value={null}
        />
      ) : null}
    </Panel>
  );
}
