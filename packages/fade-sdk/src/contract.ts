import { PictureIdSchema } from "@shikanime-studio/images/picture-id";
import { SignedIn, Visited } from "@shikanime-studio/sdk/session";
import { Schema } from "effect";
import { Rpc, RpcGroup } from "effect/rpc";
import {
  FilesAway,
  FilesNotAllowed,
  NewProjectSchema,
  NoRoomForFiles,
  NotAllowedInProject,
  PersonNotFound,
  ProjectFilesSchema,
  ProjectId,
  ProjectName,
  ProjectNotFound,
  ProjectSchema,
  ProjectWithPeopleSchema,
  TooMany,
} from "./project";
import { GivenRoleSchema, ProjectRoleSchema } from "./roles";
import {
  AlreadyOnMarket,
  MarketSchema,
  NewVersionSchema,
  NoLongerWaiting,
  NotAnAdmin,
  Note,
  OpenedModuleSchema,
  PictureContentsSchema,
  ReviewSchema,
  RoleUnknown,
  SentModuleSchema,
  SharedModuleId,
  SharedModuleNotFound,
  SharedModuleStopped,
  SharesTooMany,
  UnfitPictures,
  UnfitSettings,
} from "./shared-module";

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
      AlreadyOnMarket,
      SharedModuleNotFound,
      SharedModuleStopped,
      SharesTooMany,
      UnfitPictures,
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
  Rpc.make("listProjects", { success: Schema.Array(ProjectWithPeopleSchema) }),
  Rpc.make("getProject", {
    payload: Schema.Struct(inProject),
    success: ProjectPageSchema,
    error: ProjectNotFound,
  }),
  /** Lets the page reach its files in Boites, as far as their role allows. */
  Rpc.make("openFiles", {
    payload: Schema.Struct(inProject),
    success: ProjectFilesSchema,
    error: Schema.Union([
      ProjectNotFound,
      FilesNotAllowed,
      NoRoomForFiles,
      FilesAway,
    ]),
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

/** Everyone sees and adds what is on the marketplace, or behind a link. */
const visitors = RpcGroup.make(
  Rpc.make("listMarket", { success: MarketSchema }),
  Rpc.make("openModule", {
    payload: Schema.Struct(inModule),
    success: OpenedModuleSchema,
    error: SharedModuleNotFound,
  }),
  /** A picture that a shared effect draws with. Its id is its hash. */
  Rpc.make("openPicture", {
    payload: Schema.Struct({ picture: PictureIdSchema }),
    success: Schema.Struct({ contents: PictureContentsSchema }),
    error: SharedModuleNotFound,
  }),
  Rpc.make("countAdded", { payload: Schema.Struct(inModule) }),
).middleware(Visited);

/** What the pages of Fade ask its server. */
export class FadeRpcs extends people
  .merge(market)
  .middleware(SignedIn)
  .merge(visitors) {}
