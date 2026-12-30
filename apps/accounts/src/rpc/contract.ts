import {
  GivenRoleSchema,
  ProjectRoleSchema,
} from "@shikanime-studio/app/access/project-roles";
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
} from "@shikanime-studio/app/access/projects";
import { SignedIn } from "@shikanime-studio/app/auth/session";
import { oneTapApps } from "@shikanime-studio/app/one-tap";
import { Schema, Struct } from "effect";
import { Rpc, RpcGroup } from "effect/rpc";
import {
  AddressRefused,
  EmailNewsChoiceSchema,
  EmailNewsSchema,
  EmailUnavailable,
} from "../lib/email/choice-schema";
import { AlreadyInProject, InvitationNotFound } from "../lib/projects/refusals";
import {
  DeviceSchema,
  DeviceStateSchema,
  PushAddress,
} from "../lib/push/device-schema";

export const AuthorizedClientData = Schema.Struct({
  clientId: Schema.String,
  name: Schema.NullOr(Schema.String),
  scopes: Schema.Array(Schema.String),
  authorizedAt: Schema.NullOr(Schema.String),
});

export type AuthorizedClient = (typeof AuthorizedClientData)["Type"];

/** The studio's own apps, which one tap lets use the account. */
export const OneTapApp = Schema.Literals(Struct.keys(oneTapApps));

/** An app that can ask people for their account, for who looks after it. */
export const RegisteredAppData = Schema.Struct({
  clientId: Schema.String,
  name: Schema.NullOr(Schema.String),
  redirects: Schema.Array(Schema.String),
  /** Who registered it, or null for one of the studio's own. */
  maker: Schema.NullOr(Schema.String),
  /** Only who it belongs to can give it a new secret. */
  isOwn: Schema.Boolean,
  isOn: Schema.Boolean,
});
export type RegisteredApp = (typeof RegisteredAppData)["Type"];

/** Their role does not allow it, or not for this app. */
export class NotAllowed extends Schema.TaggedError<NotAllowed>()(
  "NotAllowed",
  {},
) {}

/** What looks like an address. Whether it is one shows when they sign in. */
export const EmailSchema = Schema.Trim.check(
  Schema.isPattern(/^[^\s@]+@[^\s@][^\s.@]*\.[^\s@]+$/, {
    message: "Expected an email address",
  }),
  Schema.isMaxLength(254),
);

/** Someone who was invited to a project and did not answer yet. */
export const InvitedSchema = Schema.Struct({
  id: Schema.String,
  email: Schema.String,
  role: GivenRoleSchema,
});

/** An invitation, for who got it. */
export const InvitationSchema = Schema.Struct({
  id: Schema.String,
  project: Schema.String,
  role: GivenRoleSchema,
  inviter: Schema.String,
});

/** A project on its page. `invited` is for its owner, and empty otherwise. */
export const ProjectPageSchema = Schema.Struct({
  ...ProjectWithPeopleSchema.fields,
  role: ProjectRoleSchema,
  invited: Schema.Array(InvitedSchema),
});
export type ProjectPage = typeof ProjectPageSchema.Type;

const inProject = { project: ProjectId };
const ChangeError = Schema.Union([ProjectNotFound, NotAllowedInProject]);
const PersonError = Schema.Union([
  ProjectNotFound,
  NotAllowedInProject,
  PersonNotFound,
]);

/** What only the owner of the account may see and do. */
export const group = RpcGroup.make(
  Rpc.make("listAuthorizedClients", {
    success: Schema.Array(AuthorizedClientData),
  }),
  Rpc.make("allowApp", {
    payload: Schema.Struct({ app: OneTapApp }),
    success: Schema.Void,
  }),
  Rpc.make("revokeClientAccess", {
    payload: Schema.Struct({ clientId: Schema.NonEmptyString }),
    success: Schema.Void,
  }),
  Rpc.make("listApps", {
    success: Schema.Array(RegisteredAppData),
    error: NotAllowed,
  }),
  Rpc.make("switchApp", {
    payload: Schema.Struct({
      clientId: Schema.NonEmptyString,
      isOn: Schema.Boolean,
    }),
    success: Schema.Void,
    error: NotAllowed,
  }),
  /** Whether people find them by their name. */
  Rpc.make("findable", { success: Schema.Boolean }),
  Rpc.make("setFindable", {
    payload: Schema.Struct({ findable: Schema.Boolean }),
    success: Schema.Void,
  }),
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
    success: Schema.Void,
    error: ChangeError,
  }),
  Rpc.make("deleteProject", {
    payload: Schema.Struct(inProject),
    success: Schema.Void,
    error: ChangeError,
  }),
  Rpc.make("changeRole", {
    payload: Schema.Struct({
      ...inProject,
      person: Schema.NonEmptyString,
      role: GivenRoleSchema,
    }),
    success: Schema.Void,
    error: PersonError,
  }),
  Rpc.make("removePerson", {
    payload: Schema.Struct({ ...inProject, person: Schema.NonEmptyString }),
    success: Schema.Void,
    error: PersonError,
  }),
  Rpc.make("leaveProject", {
    payload: Schema.Struct(inProject),
    success: Schema.Void,
    error: PersonError,
  }),
  Rpc.make("invite", {
    payload: Schema.Struct({
      ...inProject,
      email: EmailSchema,
      role: GivenRoleSchema,
    }),
    success: Schema.Void,
    error: Schema.Union([
      ProjectNotFound,
      NotAllowedInProject,
      AlreadyInProject,
      TooMany,
    ]),
  }),
  Rpc.make("cancelInvitation", {
    payload: Schema.Struct({ invitation: Schema.NonEmptyString }),
    success: Schema.Void,
    error: InvitationNotFound,
  }),
  Rpc.make("listInvitations", { success: Schema.Array(InvitationSchema) }),
  Rpc.make("answerInvitation", {
    payload: Schema.Struct({
      invitation: Schema.NonEmptyString,
      isAccepted: Schema.Boolean,
    }),
    success: Schema.Void,
    error: Schema.Union([InvitationNotFound, TooMany]),
  }),
  /** Whether a browser shows news when no app is open. */
  Rpc.make("getDevice", {
    payload: Schema.Struct({ endpoint: Schema.NullOr(PushAddress) }),
    success: DeviceStateSchema,
  }),
  Rpc.make("keepDevice", { payload: DeviceSchema, success: Schema.Void }),
  Rpc.make("forgetDevice", {
    payload: Schema.Struct({ endpoint: PushAddress }),
    success: Schema.Void,
  }),
  /** Whether they get news by email too. */
  Rpc.make("getEmailNews", { success: EmailNewsSchema }),
  Rpc.make("setEmailNews", {
    payload: EmailNewsChoiceSchema,
    success: Schema.Void,
    error: Schema.Union([AddressRefused, EmailUnavailable]),
  }),
).middleware(SignedIn);
