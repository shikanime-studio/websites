import { family, swr } from "effect/reactivity/Atom";
import { Client } from "../../rpc/client";
import { PAGE_POLICY } from "../config";

/** The projects that people share, as the pages of Fade show them. */

/** Kept after its page is left, then read again behind what is shown. */
const revalidated = swr({ staleTime: PAGE_POLICY.kept.answersFresh });

/** What changes with everything that is done to a project. */
export const Projects = ["shared-projects"];
const options = {
  timeToLive: PAGE_POLICY.kept.answers,
  reactivityKeys: Projects,
} as const;

export const onlineProjectsAtom = revalidated(
  Client.query("listProjects", undefined, options),
);
export const invitationsAtom = revalidated(
  Client.query("listInvitations", undefined, options),
);
export const onlineProjectAtom = family((project: string) =>
  revalidated(Client.query("getProject", { project }, options)),
);
