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
import { StatusControls } from "../sortie/StatusControls";
import { WhenWhere } from "../when-where/WhenWhere";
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
  // Choosing the date in the planner changes the plan before this sortie.
  const startsLocal = plan?.startsLocal ?? sortie.startsLocal;
  const moment = useMoment({ ...sortie, startsLocal });
  const hasFiles = useHasFiles(token, standing !== "visitor");
  const spots = sharedParts({ moment, hasFiles, standing, kind: sortie.kind });
  // Until someone joins, sending the link is what there is to do.
  const isUnsent = standing === "owner" && sortie.attendees.length === 0;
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
        whenWhere: onPage(
          <WhenWhere plan={plan} sortie={{ ...sortie, startsLocal }} />,
        ),
        brief: onPage(<Brief text={sortie.description} />),
        people: onPage(
          <SharedPeople
            invite={invite}
            // No one to it, once they are signed out.
            isKnown={user === null || (user !== undefined && isKnown)}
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
        nextStep: {
          spot: spots.nextStep,
          label: t("detail.nextStep"),
          content: (
            <StatusControls
              id={sortie.id}
              isDated={startsLocal !== null}
              kind={sortie.kind}
              status={sortie.status}
            />
          ),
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
