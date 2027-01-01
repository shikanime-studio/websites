import type { BrowserContext } from "@playwright/test";
import type { NewPlan, Planned } from "@shikanime-studio/sorties-sdk/plans";
import { Effect } from "effect";
import { NotAllowed } from "../access/contract";
import { PlanningRpcs, SortiesSilent } from "../planning/contract";
import { fulfillSignedIn } from "./calls";

const Calls = /\/rpc\/plans\/?$/;

/** Sorties, as far as an app that plans one sees it, in a browser test. */
export class FakePlanning {
  /** Whether they let the app plan for them. */
  isAllowed = true;
  /** So many calls get no answer, though the sortie is planned. */
  losing = 0;
  /** What was planned, by the end of its link. */
  readonly planned = new Map<string, NewPlan>();

  readonly #onPlanned: (sortie: Planned) => void;

  constructor(onPlanned: (sortie: Planned) => void = () => {}) {
    this.#onPlanned = onPlanned;
  }

  /** Before the sign-in of others: Accounts is asked for this one only. */
  async serve(context: BrowserContext) {
    await context.route(Calls, (route) =>
      fulfillSignedIn(PlanningRpcs, this.#handlers, route),
    );
    // Accounts asks them, they say yes, and are led back.
    await context.route("**/api/auth/link-social", (route) => {
      const asked = route.request().postData() ?? "";
      if (!asked.includes("accounts-sorties-plan")) return route.fallback();
      this.isAllowed = true;
      return route.fulfill({ json: { url: "/plan?asked=NotAllowed" } });
    });
  }

  readonly #handlers = PlanningRpcs.toLayer({
    check: () =>
      Effect.suspend(() =>
        this.isAllowed ? Effect.void : Effect.fail(new NotAllowed()),
      ),
    plan: (sortie) =>
      Effect.suspend(() => {
        const { token, title } = sortie;
        const isNew = !this.planned.has(token);
        this.planned.set(token, sortie);
        const planned: Planned = {
          ...{ token, title, path: `/s/${token}`, peopleCount: 1 },
          ...{ startsLocal: null, place: null },
        };
        if (isNew) this.#onPlanned(planned);
        if (this.losing > 0) {
          this.losing -= 1;
          return Effect.fail(new SortiesSilent());
        }
        return Effect.succeed(planned);
      }),
  });
}
