import type {
  DeliveryType,
  PlanPersonType,
  PlanType,
  SharedSortieType,
  SortieType,
} from "@shikanime-studio/sorties-sdk/contract";

export type Sortie = SortieType;
export type SortieList = ReadonlyArray<SortieType>;
export type Delivery = DeliveryType;
export type Plan = PlanType;
export type PlanPerson = PlanPersonType;
export type SharedSortie = SharedSortieType;
