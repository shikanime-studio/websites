import { Schema } from "effect";

/**
 * What each plan lets a person use. A plan has no price: it is a name, and a
 * number for every limit. Safe in a page, as it asks nobody anything.
 */

/** Everyone is on the first, unless the flag `plan` says otherwise. */
export const Plan = Schema.Literals(["standard", "studio"]);
export type PlanName = (typeof Plan)["Type"];
export const defaultPlan = "standard" satisfies PlanName;

/** A limit: its flag, and what each plan has until that flag says more. */
interface PlanLimit extends Readonly<Record<PlanName, number>> {
  readonly key: string;
}

const MiB = 1024 ** 2;
const GiB = 1024 ** 3;

export const limits = {
  /** The bytes behind all the links of a person that still work. */
  transferBytes: {
    key: "limit-transfer-bytes",
    standard: 512 * MiB,
    studio: 2 * GiB,
  },
  /** The bytes that a person keeps in the studio's own storage. */
  driveBytes: {
    key: "limit-drive-bytes",
    standard: 1 * GiB,
    studio: 1 * GiB,
  },
  /** The bytes that a person keeps in all their boxes, in Boites. */
  boxBytes: { key: "limit-box-bytes", standard: GiB, studio: GiB },
} satisfies Record<string, PlanLimit>;

export type LimitName = keyof typeof limits;

/**
 * What all people together can use, whatever their plans. The studio pays for
 * these, and they keep it within what is free: see each one for what that is.
 */
export const studioLimits = {
  /** The bytes in Transfert's bucket. R2 has 10 GB free for all apps. */
  transfertBytes: { key: "limit-studio-transfert-bytes", most: 5 * GiB },
} satisfies Record<string, { readonly key: string; readonly most: number }>;

export type StudioLimitName = keyof typeof studioLimits;
