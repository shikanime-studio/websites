import type { Plan, SortieDetail } from "../../lib/types";
import { StudioPanel } from "@shikanime-studio/design";
import { UserPlus } from "lucide-react";
import { useMoment } from "../../hooks/useMoment";
import { useWords } from "../../i18n/messages";
import { SITE } from "../../lib/config";
import { pageOrder, shootParts } from "../../lib/sortie/page-parts";
import { InvitePanel } from "../cast/InvitePanel";
import { ConventionPanel } from "../convention/ConventionPanel";
import { FilesPanel } from "../delivery/FilesPanel";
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
  const token = sortie.shareToken;
  const { status, isOwner } = sortie;
  const moment = useMoment(sortie);
  const has = shootParts({
    moment,
    status,
    photoCount: sortie.photos.length,
    isOwner,
  });
  return (
    <PageParts
      has={has}
      order={pageOrder({ moment, isAsked: status === "requested" })}
      parts={{
        nextStep: <NextStep sortie={sortie} />,
        positions: (
          <LiveLocations canShare isDay={moment === "day"} sortie={sortie} />
        ),
        whenWhere: (
          <>
            <WhenWhere
              isOver={moment === "after"}
              plan={plan}
              sortie={sortie}
            />
            {moment === "day" ? null : (
              <ShootMap query={sortie.locationAddress ?? ""} />
            )}
          </>
        ),
        brief: <Brief text={sortie.description} />,
        people: <ShootPeople sortie={sortie} />,
        convention: sortie.convention ? (
          <ConventionPanel slug={sortie.convention} />
        ) : null,
        photos: <ShootPhotos sortie={sortie} />,
        files: <FilesPanel sortieId={sortie.id} token={token} />,
        link: <CopyLink title={sortie.title} url={`${SITE}/s/${token}`} />,
        invites: (
          <StudioPanel icon={<UserPlus />} label={t("detail.invites")}>
            <InvitePanel
              invites={sortie.invites}
              shareToken={token}
              sortieId={sortie.id}
            />
          </StudioPanel>
        ),
      }}
    />
  );
}
