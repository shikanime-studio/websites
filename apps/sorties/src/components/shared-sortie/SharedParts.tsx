import type { ComponentProps } from "react";
import type { Moment } from "../../lib/sortie/moment";
import type { Plan, SharedSortie } from "../../lib/types";
import { StudioContentLoading, StudioTogether } from "@shikanime-studio/design";
import { useStudioUser } from "@shikanime-studio/foundation/auth/client";
import { useMoment } from "../../hooks/useMoment";
import { SITE } from "../../lib/config";
import { pageOrder, sharedParts } from "../../lib/sortie/page-parts";
import { FilesPanel } from "../delivery/FilesPanel";
import { CopyLink } from "../sortie/CopyLink";
import { LiveLocations } from "../sortie/LiveLocations";
import { PageParts } from "../sortie/PageParts";
import { ShowOnLinks } from "../sortie/ShowOnLinks";
import { SubjectPanel } from "../subject/SubjectPanel";
import { WhenWhere } from "../when-where/WhenWhere";
import { Invitation } from "./Invitation";
import { SharedGallery } from "./SharedGallery";
import { SharedPeople } from "./SharedPeople";

interface SharedPartsProps {
  sortie: SharedSortie;
  /** With who they are to this sortie. */
  plan: Plan | null;
}

/** Who looks at it, when, and what there is to do. */
interface View {
  readonly isSignedIn: boolean;
  readonly standing: Plan["viewer"];
  readonly moment: Moment;
  readonly isAnswered: boolean;
  /** Until someone joins, sending the link is what there is to do. */
  readonly isUnsent: boolean;
}

const partsOf = (
  { sortie, plan }: SharedPartsProps,
  { isSignedIn, standing, moment, isAnswered, isUnsent }: View,
): ComponentProps<typeof PageParts>["parts"] => {
  const token = sortie.shareToken;
  const isOver = moment === "after";
  return {
    link: (
      <CopyLink
        title={sortie.title}
        isNext={isUnsent}
        url={`${SITE}/s/${token}`}
      >
        {standing === "owner" && !isOver ? <ShowOnLinks token={token} /> : null}
      </CopyLink>
    ),
    answer: (
      <Invitation isSignedIn={isSignedIn} sortie={sortie} standing={standing} />
    ),
    whenWhere: <WhenWhere isOver={isOver} plan={plan} sortie={sortie} />,
    people: (
      <SharedPeople
        {...{ isOver, isAnswered, isSignedIn }}
        plan={plan}
        sortie={sortie}
      />
    ),
    subjects: <SubjectPanel subjects={sortie.subjects} />,
    photos: <SharedGallery sortie={sortie} />,
    files: <FilesPanel token={token} />,
    positions: (
      <LiveLocations
        canShare={standing !== "visitor"}
        isDay={moment === "day"}
        sortie={sortie}
      />
    ),
  };
};

/** All that is below the title of a sortie, in the order it is read. */
export function SharedParts({
  isKnown,
  ...props
}: {
  /** Whether it is known who they are to this sortie. */
  isKnown: boolean;
} & SharedPartsProps) {
  const { sortie, plan } = props;
  const user = useStudioUser();
  const moment = useMoment(sortie);
  const standing = plan?.viewer ?? "visitor";
  const has = sharedParts({ moment, standing });
  const isUnsent =
    standing === "owner" && sortie.attendees.length === 0 && moment !== "after";
  // No one to it, once they are signed out.
  const isViewerKnown = user === null || (user !== undefined && isKnown);
  // Who someone is decides what is there, and in which order.
  const isSignedIn = user !== null;
  const isAnswered = !has.answer;
  return (
    <StudioTogether isRead={isViewerKnown} waiting={<StudioContentLoading />}>
      {isViewerKnown && (
        <PageParts
          has={has}
          order={pageOrder({ moment, isUnsent })}
          parts={partsOf(props, {
            ...{ isSignedIn, standing, moment, isAnswered, isUnsent },
          })}
        />
      )}
    </StudioTogether>
  );
}
