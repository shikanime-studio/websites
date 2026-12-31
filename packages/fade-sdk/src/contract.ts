import { SignedIn, Visited } from "@shikanime-studio/sdk/session";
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
import {
  MarketSchema,
  NewVersionSchema,
  NoLongerWaiting,
  NotAnAdmin,
  Note,
  ReviewSchema,
  RoleUnknown,
  SentModuleSchema,
  SharedModuleId,
  SharedModuleNotFound,
  SharedModuleStopped,
  SharesTooMany,
  UnfitSettings,
} from "./shared-module";
import {
  CharactersSchema,
  EmailSchema,
  NewShootPersonSchema,
  NewShootSchema,
  ShootSchema,
} from "./shoot";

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
  /** What makes it a photoshoot, or null for any other project. */
  shoot: Schema.NullOr(ShootSchema),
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

const inModule = { module: SharedModuleId };
const seen = { ...inModule, number: Schema.Int };
const AdminError = Schema.Union([NotAnAdmin, RoleUnknown]);
const ReviewError = Schema.Union([AdminError, NoLongerWaiting]);
const StopError = Schema.Union([AdminError, SharedModuleNotFound]);

/** What people share on the marketplace, and what only admins do there. */
const market = RpcGroup.make(
  Rpc.make("sendModule", {
    payload: NewVersionSchema,
    /** Which version of it this is. */
    success: Schema.Int,
    error: Schema.Union([
      SharedModuleNotFound,
      SharedModuleStopped,
      SharesTooMany,
      UnfitSettings,
    ]),
  }),
  Rpc.make("listSentModules", { success: Schema.Array(SentModuleSchema) }),
  Rpc.make("leaveMarket", {
    payload: Schema.Struct(inModule),
    error: SharedModuleNotFound,
  }),
  Rpc.make("reportModule", {
    payload: Schema.Struct({ ...inModule, reason: Note }),
    error: SharedModuleNotFound,
  }),
  /** Whether the review page is for them. */
  Rpc.make("mayReview", { success: Schema.Boolean, error: RoleUnknown }),
  Rpc.make("listToReview", { success: ReviewSchema, error: AdminError }),
  Rpc.make("acceptModule", {
    payload: Schema.Struct(seen),
    error: ReviewError,
  }),
  Rpc.make("returnModule", {
    payload: Schema.Struct({ ...seen, note: Note }),
    error: ReviewError,
  }),
  Rpc.make("stopModule", {
    payload: Schema.Struct({ ...inModule, reason: Note }),
    error: StopError,
  }),
  Rpc.make("resumeModule", {
    payload: Schema.Struct(inModule),
    error: StopError,
  }),
  Rpc.make("dismissReports", {
    payload: Schema.Struct(inModule),
    error: AdminError,
  }),
);

/** Projects, for who is signed in. */
const people = RpcGroup.make(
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
  /** Asked again with the same id it is the same one, and its people stay. */
  Rpc.make("makeShoot", {
    payload: Schema.Struct({
      id: Schema.String.check(Schema.isUUID()),
      name: ProjectName,
      shoot: NewShootSchema,
    }),
    success: ProjectSchema,
    error: Schema.Union([ChangeError, TooMany]),
  }),
  Rpc.make("setCharacters", {
    payload: Schema.Struct({ ...inProject, characters: CharactersSchema }),
    error: ChangeError,
  }),
  Rpc.make("addToShoot", {
    payload: Schema.Struct({ ...inProject, person: NewShootPersonSchema }),
    error: Schema.Union([ChangeError, TooMany]),
  }),
  /** They stay in the project. */
  Rpc.make("removeFromShoot", {
    payload: Schema.Struct(person),
    error: PersonError,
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
);

/** Everyone sees and adds what is on the marketplace. */
const visitors = RpcGroup.make(
  Rpc.make("listMarket", { success: MarketSchema }),
  Rpc.make("countAdded", { payload: Schema.Struct(inModule) }),
).middleware(Visited);

/** What the pages of Fade ask its server. */
export class FadeRpcs extends people
  .merge(market)
  .middleware(SignedIn)
  .merge(visitors) {}
