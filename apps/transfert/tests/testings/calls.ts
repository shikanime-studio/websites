import type { Page, Route } from "@playwright/test";

/** One call of a page to its server, as it goes over the network. */
interface Call {
  readonly id: string;
  readonly tag: string;
  readonly payload: unknown;
}

const callOf = (route: Route): Call =>
  [route.request().postDataJSON()].flat()[0];

const ended = ({ id }: Call, exit: object) => ({
  json: [{ _tag: "Exit", requestId: id, exit }],
});

/** What a call gets instead of what the server says. */
export type Answer = (
  payload: any,
  /** What the server itself says. */
  real: () => Promise<any>,
) => unknown;

/** Answers these calls in place of the server, which has all the others. */
export const answerCalls = (page: Page, answers: Record<string, Answer>) =>
  page.route("**/rpc/", async (route) => {
    const call = callOf(route);
    const answer = answers[call.tag];
    if (!answer) return route.fallback();
    const real = async () => {
      const [{ exit }] = await (await route.fetch()).json();
      return exit.value;
    };
    const value = await answer(call.payload, real);
    await route.fulfill(ended(call, { _tag: "Success", value }));
  });

/** Loses these calls, as without a connection. */
export const loseCalls = (page: Page, ...tags: readonly string[]) =>
  page.route("**/rpc/", (route) =>
    tags.includes(callOf(route).tag) ? route.abort() : route.fallback(),
  );

/** Refuses this call, with one of the errors that its contract names. */
export const refuseCalls = (page: Page, tag: string, error: object) =>
  page.route("**/rpc/", (route) => {
    const call = callOf(route);
    if (call.tag !== tag) return route.fallback();
    const cause = [{ _tag: "Fail", error }];
    return route.fulfill(ended(call, { _tag: "Failure", cause }));
  });
