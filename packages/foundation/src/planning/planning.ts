import type { NewPlan } from "@shikanime-studio/sorties-sdk/plans";
import { askApp } from "@shikanime-studio/sdk/ask";
import { newPlanToken } from "@shikanime-studio/sorties-sdk/plans";
import { fn, make, withServerValueInitial } from "effect/reactivity/Atom";
import { permissionFor } from "../access/permission";
import { usualPlanning } from "../usual";
import { planningPath, PlanningRpcs } from "./contract";

/** Planning a sortie from any app, by way of its own server. */

const where = { url: planningPath, within: usualPlanning };

const checkPlanning = askApp(PlanningRpcs, where, (app) => app.check());

/** Whether the app may. Asked again each time that something shows it. */
export const mayPlanAtom = withServerValueInitial(make(checkPlanning));

/** Letting the app plan for them. */
export const planningPermission = permissionFor({
  page: "/plan",
  other: "Sorties",
  access: "sorties-plan",
  check: checkPlanning,
});

/**
 * Plans the sortie of one form. Trying again sends the same link, so that an
 * answer that got lost leaves no second sortie.
 */
export const planAtom = () => {
  const token = newPlanToken();
  return fn((sortie: Omit<NewPlan, "token">) =>
    askApp(PlanningRpcs, where, (app) => app.plan({ ...sortie, token })),
  );
};
