import type { ReactNode } from "react";
import type { SharedSortie } from "../../lib/types";
import { useStudioUser } from "@shikanime-studio/app/auth/client";
import { WaitingNote } from "@shikanime-studio/app/waiting-note";
import { PageShell } from "@shikanime-studio/design";
import { useHasCome } from "../../hooks/useHasCome";
import { useHasFiles } from "../../hooks/useHasFiles";
import { usePlan } from "../../hooks/usePlan";
import { useWords } from "../../i18n/messages";
import { isAboutSortie } from "../../lib/changes";
import { SITE } from "../../lib/config";
import { outbox } from "../../lib/outbox";
import { sharedParts } from "../../lib/sortie/page-parts";
import { ConventionPanel } from "../convention/ConventionPanel";
import { FilesPanel } from "../delivery/FilesPanel";
import { SortiePath } from "../navigation/SortiePath";
import { Planner } from "../planner/Planner";
import { Brief } from "../sortie/Brief";
import { CopyLink } from "../sortie/CopyLink";
import { LiveLocations } from "../sortie/LiveLocations";
import { MoreParts } from "../sortie/MoreParts";
import { PagePart } from "../sortie/PagePart";
import { StatusControls } from "../sortie/StatusControls";
import { SharedGallery } from "./SharedGallery";
import { SharedHeader } from "./SharedHeader";
import { SharedPeople } from "./SharedPeople";
import { SharedProgress } from "./SharedProgress";

/** The page behind the link of a sortie, for whoever has it. */
export function SharedSortiePage({
  sortie,
  invite,
}: {
  sortie: SharedSortie;
  invite: string | undefined;
}) {
  const t = useWords();
  const token = sortie.shareToken;
  const user = useStudioUser();
  const { plan, isKnown } = usePlan(token);
  const standing = plan?.viewer ?? "visitor";
  const spots = sharedParts({
    plan,
    standing,
    kind: sortie.kind,
    shootingDate: sortie.shootingDate,
    hasCome: useHasCome(sortie),
    hasFiles: useHasFiles(token, standing !== "visitor"),
  });
  // Until someone joins, sending the link is what there is to do.
  const isUnsent = sortie.attendees.length === 0;
  const link =
    standing === "owner" ? (
      <CopyLink
        isNext={isUnsent}
        title={sortie.title}
        url={`${SITE}/s/${token}`}
      />
    ) : null;
  const planner = {
    spot: spots.planner,
    label: t("plan.title"),
    content: plan ? <Planner plan={plan} token={token} /> : null,
  };
  const files = {
    spot: spots.files,
    label: t("files.title"),
    content: <FilesPanel sortieId={sortie.id} token={token} />,
  };
  const positions = {
    spot: spots.positions,
    label: t("live.title"),
    content: (
      <LiveLocations
        canShare={standing !== "visitor"}
        myName={user?.name ?? null}
        token={token}
      />
    ),
  };
  const nextStep = {
    spot: spots.nextStep,
    label: t("detail.nextStep"),
    content: (
      <StatusControls
        id={sortie.id}
        isDated={sortie.shootingDate !== null}
        kind={sortie.kind}
        status={sortie.status}
      />
    ),
  };
  return (
    <>
      <SortiePath current={sortie.title} />
      <PageShell>
        <SharedHeader plan={plan} sortie={sortie} />
        <WaitingNote
          isAbout={(change) => isAboutSortie(change, sortie)}
          outbox={outbox}
        />
        {isUnsent ? link : null}
        {sortie.kind === "shoot" ? <SharedProgress sortie={sortie} /> : null}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.6fr_1fr] lg:items-start">
          <div className="flex flex-col gap-6">
            <Plans sortie={sortie}>
              <PagePart part={planner} />
            </Plans>
            <PagePart part={files} />
          </div>
          <div className="flex flex-col gap-6">
            <SharedPeople
              invite={invite}
              // No one to it, once they are signed out.
              isKnown={user === null || (user !== undefined && isKnown)}
              isSignedIn={user !== null}
              sortie={sortie}
              standing={standing}
            />
            {isUnsent ? null : link}
            <PagePart part={nextStep} />
            <PagePart part={positions} />
          </div>
        </div>
        <MoreParts of={[planner, files, positions, nextStep]} />
        <p className="studio-label">{t("sortie.privateNote")}</p>
      </PageShell>
    </>
  );
}

/** What is going to be done, with when it can be in the middle of it. */
function Plans({
  sortie,
  children,
}: {
  sortie: SharedSortie;
  children: ReactNode;
}) {
  return (
    <>
      <Brief text={sortie.description} />
      {children}
      {sortie.convention ? <ConventionPanel slug={sortie.convention} /> : null}
      <SharedGallery sortie={sortie} />
    </>
  );
}
