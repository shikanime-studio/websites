import { SignedIn } from "@shikanime-studio/sdk/session";
import { Schema } from "effect";
import { Rpc, RpcGroup } from "effect/rpc";
import {
  NewProjectSchema,
  NotAllowedInProject,
  PersonNotFound,
  ProjectId,
  ProjectName,
  ProjectNotFound,
  ProjectSchema,
  ProjectWithPeopleSchema,
  TooMany,
} from "./project";
import { ProjectReleaseSchema, SentReleaseSchema } from "./releases";
import { GivenRoleSchema, ProjectRoleSchema } from "./roles";

/** What looks like an address. Whether it is one shows when they sign in. */
export const EmailSchema = Schema.Trim.check(
  Schema.isPattern(/^[^\s@]+@[^\s@][^\s.@]*\.[^\s@]+$/, {
    message: "Expected an email address",
  }),
  Schema.isMaxLength(254),
);

/** Someone who was invited to a project and did not answer yet. */
const InvitedSchema = Schema.Struct({
  id: Schema.String,
  email: Schema.String,
  role: GivenRoleSchema,
});

/** An invitation, for who got it. */
const InvitationSchema = Schema.Struct({
  id: Schema.String,
  project: Schema.String,
  role: GivenRoleSchema,
  inviter: Schema.String,
});

/** A project on its page. `invited` is for its owner, and empty otherwise. */
const ProjectPageSchema = Schema.Struct({
  ...ProjectWithPeopleSchema.fields,
  role: ProjectRoleSchema,
  invited: Schema.Array(InvitedSchema),
  /** What was sent of its photos and can still be had, the latest first. */
  releases: Schema.Array(ProjectReleaseSchema),
  /** Which of its people is asking. */
  you: Schema.String,
});
export type ProjectPage = typeof ProjectPageSchema.Type;

/** It was taken back, answered or left too long, or is for someone else. */
export class InvitationNotFound extends Schema.TaggedError<InvitationNotFound>()(
  "InvitationNotFound",
  {},
) {}

/** They are in the project already. */
export class AlreadyInProject extends Schema.TaggedError<AlreadyInProject>()(
  "AlreadyInProject",
  {},
) {}

const inProject = { project: ProjectId };
const person = { ...inProject, person: Schema.NonEmptyString };
const invitation = Schema.Struct({ invitation: Schema.NonEmptyString });
const ChangeError = Schema.Union([ProjectNotFound, NotAllowedInProject]);
const PersonError = Schema.Union([ChangeError, PersonNotFound]);

/** What the pages of Fade ask its server, for who is signed in. */
export class FadeRpcs extends RpcGroup.make(
  Rpc.make("listProjects", { success: Schema.Array(ProjectSchema) }),
  Rpc.make("getProject", {
    payload: Schema.Struct(inProject),
    success: ProjectPageSchema,
    error: ProjectNotFound,
  }),
  Rpc.make("makeProject", {
    payload: NewProjectSchema,
    success: ProjectSchema,
    error: Schema.Union([NotAllowedInProject, TooMany]),
  }),
  Rpc.make("renameProject", {
    payload: Schema.Struct({ ...inProject, name: ProjectName }),
    error: ChangeError,
  }),
  Rpc.make("deleteProject", {
    payload: Schema.Struct(inProject),
    error: ChangeError,
  }),
  Rpc.make("keepRelease", {
    payload: Schema.Struct({ ...inProject, release: SentReleaseSchema }),
    error: Schema.Union([ChangeError, TooMany]),
  }),
  Rpc.make("changeRole", {
    payload: Schema.Struct({ ...person, role: GivenRoleSchema }),
    error: PersonError,
  }),
  Rpc.make("removePerson", {
    payload: Schema.Struct(person),
    error: PersonError,
  }),
  Rpc.make("leaveProject", {
    payload: Schema.Struct(inProject),
    error: PersonError,
  }),
  Rpc.make("invite", {
    payload: Schema.Struct({
      ...{ ...inProject, email: EmailSchema, role: GivenRoleSchema },
    }),
    error: Schema.Union([ChangeError, AlreadyInProject, TooMany]),
  }),
  Rpc.make("cancelInvitation", {
    payload: invitation,
    error: InvitationNotFound,
  }),
  Rpc.make("listInvitations", { success: Schema.Array(InvitationSchema) }),
  Rpc.make("acceptInvitation", {
    payload: invitation,
    error: Schema.Union([InvitationNotFound, TooMany]),
  }),
  Rpc.make("declineInvitation", {
    payload: invitation,
    error: InvitationNotFound,
  }),
).middleware(SignedIn) {}
