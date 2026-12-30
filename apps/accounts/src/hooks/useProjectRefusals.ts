import type {
  NotAllowedInProject,
  PersonNotFound,
  ProjectNotFound,
  TooMany,
} from "@shikanime-studio/app/access/projects";
import type {
  AlreadyInProject,
  InvitationNotFound,
} from "../lib/projects/refusals";
import { Match } from "effect";
import { useWords } from "../i18n/messages";

type Refusal =
  | AlreadyInProject
  | InvitationNotFound
  | NotAllowedInProject
  | PersonNotFound
  | ProjectNotFound
  | TooMany;

/** Why a change to a project was refused. A new reason needs its words here. */
export function useProjectRefusals() {
  const t = useWords();
  return Match.typeTags<Refusal, string>()({
    AlreadyInProject: () => t("project.alreadyIn"),
    InvitationNotFound: () => t("projects.invitationGone"),
    NotAllowedInProject: () => t("project.ownerOnly"),
    PersonNotFound: () => t("project.personGone"),
    ProjectNotFound: () =>
      `${t("project.notFound")}. ${t("project.notFoundHint")}`,
    TooMany: () => t("projects.tooMany"),
  });
}
