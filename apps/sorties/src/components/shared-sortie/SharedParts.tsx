import type { Plan, SharedSortie } from "../../lib/types";
import { StudioContentLoading } from "@shikanime-studio/design";
import { useStudioUser } from "@shikanime-studio/foundation/auth/client";
import { useMoment } from "../../hooks/useMoment";
import { SITE } from "../../lib/config";
import { pageOrder, sharedParts } from "../../lib/sortie/page-parts";
import { ConventionPanel } from "../convention/ConventionPanel";
import { FilesPanel } from "../delivery/FilesPanel";
import { Brief } from "../sortie/Brief";
import { CopyLink } from "../sortie/CopyLink";
import { LiveLocations } from "../sortie/LiveLocations";
import { NotesPart } from "../sortie/NotesPart";
import { PageParts } from "../sortie/PageParts";
import { WhenWhere } from "../when-where/WhenWhere";
import { Invitation } from "./Invitation";
import { SharedGallery } from "./SharedGallery";
import { SharedPeople } from "./SharedPeople";

/** All that is below the title of a sortie, in the order it is read. */
export function SharedParts({
  sortie,
  invite,
  plan,
  isKnown,
}: {
  sortie: SharedSortie;
  invite: string | undefined;
  /** With who they are to this sortie. */
  plan: Plan | null;
  /** Whether that is known yet. */
  isKnown: boolean;
}) {
  const user = useStudioUser();
  const token = sortie.shareToken;
  const standing = plan?.viewer ?? "visitor";
  const moment = useMoment(sortie);
  const has = sharedParts({
    moment,
    standing,
    isInvited: invite !== undefined,
  });
  // No one to it, once they are signed out.
  const isViewerKnown = user === null || (user !== undefined && isKnown);
  // Until someone joins, sending the link is what there is to do.
  const isOver = moment === "after";
  const isUnsent =
    standing === "owner" && sortie.attendees.length === 0 && !isOver;
  // Who someone is decides what is there, and in which order.
  if (!isViewerKnown) return <StudioContentLoading />;
  return (
    <PageParts
      has={has}
      order={pageOrder({ moment, isUnsent })}
      parts={{
        link: (
          <CopyLink
            title={sortie.title}
            isNext={isUnsent}
            url={`${SITE}/s/${token}`}
          />
        ),
        answer: (
          <Invitation
            invite={invite}
            isSignedIn={user !== null}
            sortie={sortie}
            standing={standing}
          />
        ),
        whenWhere: <WhenWhere isOver={isOver} plan={plan} sortie={sortie} />,
        brief: <Brief text={sortie.description} />,
        people: (
          <SharedPeople
            invite={invite}
            isOver={isOver}
            isAnswered={!has.answer}
            isSignedIn={user !== null}
            plan={plan}
            sortie={sortie}
          />
        ),
        convention: sortie.convention ? (
          <ConventionPanel slug={sortie.convention} />
        ) : null,
        photos: <SharedGallery sortie={sortie} />,
        files: <FilesPanel sortieId={sortie.id} token={token} />,
        notes: (
          <NotesPart id={sortie.id} notes={sortie.description} token={token} />
        ),
        positions: (
          <LiveLocations
            canShare={standing !== "visitor"}
            isDay={moment === "day"}
            sortie={sortie}
          />
        ),
      }}
    />
  );
}
