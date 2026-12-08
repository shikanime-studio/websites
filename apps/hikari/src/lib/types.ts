import type {
  CastMemberType,
  CharacterRefType,
  CommissionDetailType,
  CommissionType,
  InviteLinkType,
  NotificationItemType,
  PublicProfileType,
} from "../rpc/contract";
import type { CommissionRole, CommissionStatus, Locale } from "../schema";

export type { CommissionRole, CommissionStatus, Locale };
export type Commission = CommissionType;
export type CommissionList = ReadonlyArray<CommissionType>;
export type NotificationItem = NotificationItemType;
export type NotificationList = ReadonlyArray<NotificationItemType>;
export type PhotoListItem = CommissionDetailType["photos"][number];
export type CharacterRef = CharacterRefType;
export type CastMember = CastMemberType;
export type InviteLink = InviteLinkType;
export type CommissionDetail = CommissionDetailType;
export type PublicProfile = PublicProfileType;
