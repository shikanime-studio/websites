import type { Page, Route } from "@playwright/test";
import type { StudioUser } from "@shikanime-studio/sdk/session";
import {
  visitorPath,
  VisitorRpcs,
} from "@shikanime-studio/accounts-sdk/visitor";
import { developmentSite } from "@shikanime-studio/design/ports";
import { Visited, Visitor } from "@shikanime-studio/sdk/session";
import { Effect, Layer } from "effect";
import { toWebHandler } from "effect/http/HttpEffect";
import { RpcSerialization, RpcServer } from "effect/rpc";
import * as fc from "fast-check";

export const accountsSite = developmentSite("accounts");

export const someone: fc.Arbitrary<StudioUser> = fc.record({
  id: fc.uuid(),
  name: fc.stringMatching(/^[A-Z][a-z]{3,9}$/),
  email: fc.emailAddress({ size: "small" }),
  image: fc.constant(null),
});

/** Lets the pages of the site in, with their cookies. */
const letIn = {
  "access-control-allow-origin": developmentSite("www"),
  "access-control-allow-credentials": "true",
  "access-control-allow-headers": "content-type",
};

/** Knows `user` until they sign out. */
function visitorOf(user: StudioUser | null) {
  let here = user;
  const signOut = Effect.sync(() => {
    here = null;
  });
  return Layer.merge(
    VisitorRpcs.toLayer({ whoIsHere: () => Visitor, signOut: () => signOut }),
    Layer.succeed(Visited, (call) =>
      Effect.suspend(() => Effect.provideService(call, Visitor, here)),
    ),
  );
}

const answerWith = (handlers: ReturnType<typeof visitorOf>) =>
  toWebHandler(
    Layer.build(Layer.merge(handlers, RpcSerialization.layerJson)).pipe(
      Effect.flatMap((services) =>
        Effect.provide(RpcServer.toHttpEffect(VisitorRpcs), services),
      ),
      Effect.flatten,
    ),
  );

const requestOf = async (route: Route) =>
  new Request(route.request().url(), {
    method: "POST",
    headers: await route.request().allHeaders(),
    body: route.request().postData(),
  });

const reply = async (route: Route, answer: Response) =>
  route.fulfill({
    status: answer.status,
    headers: { ...Object.fromEntries(answer.headers), ...letIn },
    body: await answer.text(),
  });

/** Stands in for Accounts, where `user` is signed in. */
export async function answerForAccounts(page: Page, user: StudioUser | null) {
  const answer = answerWith(visitorOf(user));
  await page.route(`${accountsSite}${visitorPath}{,/}`, async (route) =>
    route.request().method() === "OPTIONS"
      ? route.fulfill({ status: 204, headers: letIn })
      : reply(route, await answer(await requestOf(route))),
  );
}
