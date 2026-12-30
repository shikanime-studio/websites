import type { Plan, SortieDetail } from "../../lib/types";
import { useStudioUser } from "@shikanime-studio/app/auth/client";
import { useHasFiles } from "../../hooks/useHasFiles";
import { useMoment } from "../../hooks/useMoment";
import { useWords } from "../../i18n/messages";
import { SITE } from "../../lib/config";
import { pageOrder, shootParts } from "../../lib/sortie/page-parts";
import { onPage } from "../../lib/sortie/sortie-part";
import { InvitePanel } from "../cast/InvitePanel";
import { ConventionPanel } from "../convention/ConventionPanel";
import { FilesPanel } from "../delivery/FilesPanel";
import { Panel } from "../pages/Panel";
import { Brief } from "../sortie/Brief";
import { CopyLink } from "../sortie/CopyLink";
import { LiveLocations } from "../sortie/LiveLocations";
import { PageParts } from "../sortie/PageParts";
import { WhenWhere } from "../when-where/WhenWhere";
import { NextStep } from "./NextStep";
import { ShootMap } from "./ShootMap";
import { ShootPeople } from "./ShootPeople";
import { ShootPhotos } from "./ShootPhotos";

/** All that is below the title of a shoot, in the order it is read. */
export function ShootParts({
  sortie,
  plan,
}: {
  sortie: SortieDetail;
  plan: Plan | null;
}) {
  const t = useWords();
  const user = useStudioUser();
  const token = sortie.shareToken;
  // Choosing the date in the planner changes the plan before this shoot.
  const startsLocal = plan?.startsLocal ?? sortie.startsLocal;
  const { status, isOwner } = sortie;
  const moment = useMoment({ ...sortie, startsLocal });
  const spots = shootParts({
    moment,
    hasFiles: useHasFiles(token, true),
    status,
    photoCount: sortie.photos.length,
    isOwner,
  });
  return (
    <PageParts
      order={pageOrder({ moment, isAsked: status === "requested" })}
      parts={{
        nextStep: {
          spot: spots.nextStep,
          label: t("detail.nextStep"),
          content: <NextStep sortie={sortie} />,
        },
        positions: {
          spot: spots.positions,
          label: t("live.title"),
          content: (
            <LiveLocations canShare myName={user?.name ?? null} token={token} />
          ),
        },
        whenWhere: onPage(
          <>
            <WhenWhere plan={plan} sortie={{ ...sortie, startsLocal }} />
            {moment === "day" ? null : (
              <ShootMap query={sortie.locationAddress ?? ""} />
            )}
          </>,
        ),
        brief: onPage(<Brief text={sortie.description} />),
        people: onPage(<ShootPeople sortie={sortie} />),
        ...(sortie.convention
          ? { convention: onPage(<ConventionPanel slug={sortie.convention} />) }
          : {}),
        photos: {
          spot: spots.photos,
          label: t("detail.photos"),
          content: <ShootPhotos sortie={sortie} />,
        },
        files: {
          spot: spots.files,
          label: t("files.title"),
          content: <FilesPanel sortieId={sortie.id} token={token} />,
        },
        link: onPage(
          <CopyLink title={sortie.title} url={`${SITE}/s/${token}`} />,
        ),
        invites: {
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
        },
      }}
    />
  );
}
