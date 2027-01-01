import type { LocalAccess } from "@shikanime-studio/accounts-sdk/local-key";
import { useAtomSet } from "@effect/atom-react";
import {
  KeyAccess,
  KeyOwner,
  LocalKeyRpcs,
} from "@shikanime-studio/accounts-sdk/local-key";
import { answerRpc } from "@shikanime-studio/sdk/rpc-server";
import { Effect, Layer } from "effect";
import * as fc from "fast-check";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "vitest-browser-react";
import { page } from "vitest/browser";
import {
  type AssistantState,
  assistantStateAtom,
  NoAssistant,
} from "../../assistant/assistant-state";
import { AssistantSettings } from "./AssistantSettings";

/** The settings, with a button that stands in for what happens to the room. */
function Settings({
  site,
  state,
  accountsSite = "https://accounts.test",
}: {
  site: string;
  state: AssistantState;
  accountsSite?: string;
}) {
  const setState = useAtomSet(assistantStateAtom);
  return (
    <>
      <button type="button" onClick={() => setState(state)}>
        Later
      </button>
      <AssistantSettings
        accountsSite={accountsSite}
        nameOfTool={(tool) => tool}
        site={site}
      />
    </>
  );
}

/** Has Accounts say this of the programs on the computer. */
const accountsSays = (access: LocalAccess) =>
  vi.stubGlobal("fetch", (input: RequestInfo | URL, init?: RequestInit) =>
    answerRpc(
      LocalKeyRpcs,
      Layer.merge(
        LocalKeyRpcs.toLayer({ localAccess: () => Effect.succeed(access) }),
        Layer.succeed(KeyAccess, (call) =>
          Effect.provideService(call, KeyOwner, { person: null }),
        ),
      ),
      new Request(input, init),
    ),
  );
beforeEach(() => accountsSays({ _tag: "SignedOut" }));
afterEach(() => vi.unstubAllGlobals());

const room: AssistantState = { ...NoAssistant, connected: new Set(["room"]) };
const program: AssistantState = {
  ...NoAssistant,
  connected: new Set([47_821]),
};
const asked = { tool: "view_photo", input: {}, by: "Claude" };
const later = () => page.getByRole("button", { name: "Later" }).click();

describe("the settings for assistants", () => {
  it("show the address of the app, whichever it is", async () => {
    await fc.assert(
      fc.asyncProperty(fc.domain(), async (domain) => {
        await cleanup();
        await render(<Settings site={`https://${domain}`} state={room} />);
        await expect
          .element(page.getByText(`https://${domain}/mcp`, { exact: true }))
          .toBeVisible();
      }),
      { numRuns: 5, endOnFailure: true },
    );
  });

  it("say to sign in first without an account", async () => {
    await render(
      <Settings
        accountsSite="https://out.test"
        site="https://fade.test"
        state={room}
      />,
    );
    await expect.element(page.getByText("Sign in first")).toBeVisible();
  });

  it("say which way an assistant uses the app, and what it asked", async () => {
    accountsSays({ _tag: "NoProgram" });
    for (const [state, said] of [
      [program, "Connected on this computer"],
      [
        { ...program, last: { ...asked, way: 47_821 } },
        "Claude, on this computer: view_photo",
      ],
      [room, /^Ready while this app is open/],
      [
        { ...room, last: { ...asked, way: "room" } },
        "Claude, online: view_photo",
      ],
      // It is gone, and the one online has asked for nothing.
      [{ ...room, last: { ...asked, way: 47_821 } }, /^Ready while/],
    ] satisfies [AssistantState, RegExp | string][]) {
      await cleanup();
      await render(
        <Settings
          accountsSite="https://here.test"
          site="https://fade.test"
          state={state}
        />,
      );
      await later();
      await expect.element(page.getByText(said)).toBeVisible();
    }
  });
});
