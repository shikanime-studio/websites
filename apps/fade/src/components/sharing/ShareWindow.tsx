import type { ProjectPage } from "@shikanime-studio/fade-sdk/contract";
import type { StudioUser } from "@shikanime-studio/sdk/session";
import type { Project } from "../../lib/projects/projects";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { Text } from "@astryxdesign/core/Text";
import { useAtomValue } from "@effect/atom-react";
import {
  SignInButton,
  useStudioUser,
} from "@shikanime-studio/foundation/auth/client";
import { matchWithError } from "effect/reactivity/AsyncResult";
import { useWords } from "../../i18n/messages";
import { boxIdOf } from "../../lib/box/box-files";
import { onlineProjectAtom } from "../../lib/sharing/sharing-atoms";
import { SyncProject } from "../box/SyncProject";
import { InviteSomeone } from "./InviteSomeone";
import { LeaveProject } from "./LeaveProject";
import { SharedPeople } from "./SharedPeople";

/** As long as the server does not know it, nobody else can be in it. */
const onlyMe = (
  project: Project,
  { id, name, image }: StudioUser,
): ProjectPage => {
  const me = { id, name, image: image ?? null };
  return {
    ...{ id: boxIdOf(project), name: project.name, role: "owner", owner: me },
    ...{ people: [{ ...me, role: "owner" }], invited: [], you: id },
    releases: [],
  };
};

/** What the window says, for who is signed in and who is not. */
export function ShareWindow({ project }: { project: Project }) {
  const t = useWords();
  const user = useStudioUser();
  if (user === undefined) return <Skeleton height={180} />;
  if (user === null) {
    return (
      <div className="flex flex-col items-start gap-4">
        <Text>{t("share.signIn")}</Text>
        <SignInButton size="md" />
      </div>
    );
  }
  return project.shared === undefined ? (
    <Parts project={project} page={onlyMe(project, user)} />
  ) : (
    <Online project={project} user={user} />
  );
}

function Online({ project, user }: { project: Project; user: StudioUser }) {
  const t = useWords();
  const page = useAtomValue(onlineProjectAtom(boxIdOf(project)));
  const failed = <Text role="alert">{t("sharing.failed")}</Text>;
  return matchWithError(page, {
    onInitial: () => <Skeleton height={180} />,
    onError: ({ _tag }) =>
      _tag === "ProjectNotFound" ? (
        <Parts project={project} page={onlyMe(project, user)} />
      ) : (
        failed
      ),
    onDefect: () => failed,
    onSuccess: ({ value }) => <Parts project={project} page={value} />,
  });
}

function Parts({ project, page }: { project: Project; page: ProjectPage }) {
  const isOwner = page.role === "owner";
  const isAlone = page.people.length + page.invited.length === 1;
  return (
    <div className="flex flex-col gap-4">
      <InviteSomeone isOwner={isOwner} />
      <SharedPeople project={page} />
      <div className="border-border flex flex-col items-start gap-4 border-t pt-4">
        <SyncProject project={project} isNeeded={!isAlone} />
        {!isOwner && <LeaveProject project={project} />}
      </div>
    </div>
  );
}
