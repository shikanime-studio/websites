import type { NobodyFound } from "@shikanime-studio/accounts-sdk/people";
import type {
  AccountsAway,
  AlreadyAnswered,
  FadeAway,
  FadeFull,
  InviteOver,
  NoPhotographer,
  NotAllowed,
  NotOffered,
  NotTakingRequests,
  ReiyaAway,
  SortieNotFound,
  StudioFull,
  TransfertAway,
  TransfertFull,
  Unfit,
} from "@shikanime-studio/sorties-sdk/contract";
import type { MessageKey } from "../i18n/messages";
import { NotConnected } from "@shikanime-studio/sorties-sdk/contract";
import { Cause, Match, Option } from "effect";
import { FileNotSent } from "./delivery/send";

/** All that can go wrong with what someone asks Sorties to do. */
export type Failure =
  | AccountsAway
  | AlreadyAnswered
  | FadeAway
  | FadeFull
  | FileNotSent
  | InviteOver
  | NobodyFound
  | NoPhotographer
  | NotAllowed
  | NotConnected
  | NotOffered
  | NotTakingRequests
  | ReiyaAway
  | SortieNotFound
  | StudioFull
  | TransfertAway
  | TransfertFull
  | Unfit;

/**
 * Why, and what helps. One without words does not compile. What any call can
 * meet, such as no connection, has its words in `packages/foundation`.
 */
export const failureOf = Match.typeTags<Failure, MessageKey>()({
  AccountsAway: () => "failed.accountsAway",
  AlreadyAnswered: () => "failed.alreadyAnswered",
  FadeAway: () => "failed.fadeAway",
  FadeFull: () => "failed.fadeFull",
  FileNotSent: () => "failed.fileNotSent",
  InviteOver: () => "failed.inviteOver",
  NobodyFound: () => "failed.nobodyFound",
  NoPhotographer: ({ asked }) => `failed.noPhotographer.${asked}`,
  NotAllowed: () => "failed.notAllowed",
  NotConnected: () => "failed.notConnected",
  NotOffered: () => "failed.notOffered",
  NotTakingRequests: () => "failed.notTakingRequests",
  ReiyaAway: () => "failed.reiyaAway",
  SortieNotFound: () => "failed.sortieNotFound",
  StudioFull: () => "failed.studioFull",
  TransfertAway: () => "failed.transfertAway",
  TransfertFull: () => "failed.transfertFull",
  Unfit: ({ field }) => `failed.unfit.${field}`,
});

/** Whether to ask again to use another app in someone's name. */
export const isRefused = <E>(cause: Cause.Cause<Failure | E>): boolean =>
  Option.exists(
    Cause.findErrorOption(cause),
    (error) =>
      error instanceof NotConnected ||
      (error instanceof FileNotSent && error.status === 403),
  );
