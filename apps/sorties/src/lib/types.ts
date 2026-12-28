import type {
  CastMemberType,
  CharacterRefType,
  DeliveryType,
  InviteLinkType,
  NotificationItemType,
  PlanPersonType,
  PlanType,
  PublicProfileType,
  SharedSortieType,
  SortieDetailType,
  SortieType,
} from "../rpc/contract";
import type { SortieKind, SortieRole, SortieStatus } from "../schema";

export type { SortieKind, SortieRole, SortieStatus };
export type Sortie = SortieType;
export type SortieList = ReadonlyArray<SortieType>;
export type NotificationItem = NotificationItemType;
export type NotificationList = ReadonlyArray<NotificationItemType>;
export type PhotoListItem = SortieDetailType["photos"][number];
export type CharacterRef = CharacterRefType;
export type CastMember = CastMemberType;
export type InviteLink = InviteLinkType;
export type SortieDetail = SortieDetailType;
export type PublicProfile = PublicProfileType;
export type Delivery = DeliveryType;
export type Plan = PlanType;
export type PlanPerson = PlanPersonType;
export type SharedSortie = SharedSortieType;
