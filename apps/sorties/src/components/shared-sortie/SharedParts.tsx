import type { Plan, SharedSortie } from "../../lib/types";
import { useStudioUser } from "@shikanime-studio/app/auth/client";
import { useHasFiles } from "../../hooks/useHasFiles";
import { useMoment } from "../../hooks/useMoment";
import { useWords } from "../../i18n/messages";
import { SITE } from "../../lib/config";
import { pageOrder, sharedParts } from "../../lib/sortie/page-parts";
import { onPage } from "../../lib/sortie/sortie-part";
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
  const t = useWords();
  const user = useStudioUser();
  const token = sortie.shareToken;
  const standing = plan?.viewer ?? "visitor";
  const moment = useMoment(sortie);
  const hasFiles = useHasFiles(token, standing !== "visitor");
  const spots = sharedParts({
    moment,
    hasFiles,
    standing,
    isInvited: invite !== undefined,
  });
  // No one to it, once they are signed out.
  const isViewerKnown = user === null || (user !== undefined && isKnown);
  // Until someone joins, sending the link is what there is to do.
  const isOver = moment === "after";
  const isUnsent =
    standing === "owner" && sortie.attendees.length === 0 && !isOver;
  return (
    <PageParts
      order={pageOrder({ moment, isUnsent })}
      parts={{
        ...(standing === "owner"
          ? {
              link: onPage(
                <CopyLink
                  title={sortie.title}
                  isNext={isUnsent}
                  url={`${SITE}/s/${token}`}
                />,
              ),
            }
          : {}),
        answer: {
          spot: spots.answer,
          label: t("people.title"),
          content: (
            <Invitation
              invite={invite}
              isKnown={isViewerKnown}
              isSignedIn={user !== null}
              sortie={sortie}
              standing={standing}
            />
          ),
        },
        whenWhere: onPage(
          <WhenWhere isOver={isOver} plan={plan} sortie={sortie} />,
        ),
        brief: onPage(<Brief text={sortie.description} />),
        people: onPage(
          <SharedPeople
            invite={invite}
            isOver={isOver}
            isAnswered={isViewerKnown && spots.answer === "nowhere"}
            isSignedIn={user !== null}
            plan={plan}
            sortie={sortie}
          />,
        ),
        ...(sortie.convention
          ? { convention: onPage(<ConventionPanel slug={sortie.convention} />) }
          : {}),
        photos: onPage(<SharedGallery sortie={sortie} />),
        files: {
          spot: spots.files,
          label: t("files.title"),
          content: <FilesPanel sortieId={sortie.id} token={token} />,
        },
        notes: {
          spot: spots.notes,
          label: t("form.fieldNotes"),
          content: (
            <NotesPart
              id={sortie.id}
              notes={sortie.description}
              token={token}
            />
          ),
        },
        positions: {
          spot: spots.positions,
          label: t("live.title"),
          content: (
            <LiveLocations
              canShare={standing !== "visitor"}
              myName={user?.name ?? null}
              token={token}
            />
          ),
        },
      }}
    />
  );
}
