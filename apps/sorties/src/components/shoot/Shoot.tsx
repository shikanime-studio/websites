import type { SortieDetail } from "../../lib/types";
import { WaitingNote } from "@shikanime-studio/app/waiting-note";
import { PageShell, StudioLoading } from "@shikanime-studio/design";
import { useHasCome } from "../../hooks/useHasCome";
import { useHasFiles } from "../../hooks/useHasFiles";
import { usePlan } from "../../hooks/usePlan";
import { useWords } from "../../i18n/messages";
import { isAboutSortie } from "../../lib/changes";
import { SITE } from "../../lib/config";
import { outbox } from "../../lib/outbox";
import { shootParts } from "../../lib/sortie/page-parts";
import { InvitePanel } from "../cast/InvitePanel";
import { ConventionPanel } from "../convention/ConventionPanel";
import { FilesPanel } from "../delivery/FilesPanel";
import { SortiePath } from "../navigation/SortiePath";
import { Panel } from "../pages/Panel";
import { Planner } from "../planner/Planner";
import { Brief } from "../sortie/Brief";
import { CopyLink } from "../sortie/CopyLink";
import { MoreParts } from "../sortie/MoreParts";
import { PagePart } from "../sortie/PagePart";
import { NextStep } from "./NextStep";
import { ShootHeader } from "./ShootHeader";
import { ShootMap } from "./ShootMap";
import { ShootPeople } from "./ShootPeople";
import { ShootPhotos } from "./ShootPhotos";
import { ShootProgress } from "./ShootProgress";

/** A shoot: what it is, what is next, and the rest folded away below. */
export function Shoot({ sortie }: { sortie: SortieDetail }) {
  const t = useWords();
  const token = sortie.shareToken;
  const { plan, isKnown } = usePlan(token);
  // Choosing the date in the planner changes the plan before this shoot.
  const shootingDate = plan?.shootingDate ?? sortie.shootingDate;
  const spots = shootParts({
    plan,
    shootingDate,
    hasCome: useHasCome({ ...sortie, shootingDate }),
    hasFiles: useHasFiles(token, true),
    status: sortie.status,
    photoCount: sortie.photos.length,
    isOwner: sortie.isOwner,
  });
  const planner = {
    spot: spots.planner,
    label: t("plan.title"),
    content: plan ? <Planner plan={plan} token={token} /> : null,
  };
  const invites = {
    spot: spots.invites,
    label: t("detail.invites"),
    content: (
      <Panel label={t("detail.invites")}>
        <InvitePanel
          invites={sortie.invites}
          shareToken={token}
          sortieId={sortie.id}
        />
      </Panel>
    ),
  };
  const photos = {
    spot: spots.photos,
    label: t("detail.photos"),
    content: <ShootPhotos sortie={sortie} />,
  };
  const files = {
    spot: spots.files,
    label: t("files.title"),
    content: <FilesPanel sortieId={sortie.id} token={token} />,
  };
  const nextStep = {
    spot: spots.nextStep,
    label: t("detail.nextStep"),
    content: <NextStep sortie={sortie} />,
  };
  return (
    <>
      <SortiePath current={sortie.title} />
      <PageShell>
        <ShootHeader sortie={{ ...sortie, shootingDate }} />
        <WaitingNote
          isAbout={(change) => isAboutSortie(change, sortie)}
          outbox={outbox}
        />
        <ShootProgress status={sortie.status} />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.6fr_1fr] lg:items-start">
          <div className="flex flex-col gap-6">
            <Brief text={sortie.description} />
            <PagePart part={planner} />
            {isKnown ? null : <StudioLoading />}
            {sortie.convention ? (
              <ConventionPanel slug={sortie.convention} />
            ) : null}
            <PagePart part={photos} />
            <PagePart part={files} />
          </div>
          <div className="flex flex-col gap-6">
            <PagePart part={nextStep} />
            <ShootPeople sortie={sortie} />
            <CopyLink title={sortie.title} url={`${SITE}/s/${token}`} />
            <ShootMap query={sortie.locationQuery ?? ""} />
          </div>
        </div>
        <MoreParts of={[planner, invites, photos, files, nextStep]} />
      </PageShell>
    </>
  );
}
