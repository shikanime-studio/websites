import type { Page } from "@playwright/test";
import type { SortieLine } from "@shikanime-studio/sorties-sdk/about";
import { Option, Schema } from "effect";

/** A page asking for the sorties of its reader, alone in its request. */
const readAsk = Schema.decodeUnknownOption(
  Schema.Struct({ id: Schema.Int, tag: Schema.Literal("getMySorties") }),
);

const RpcAddress = /\/rpc\/?$/;

/**
 * Someone who is signed in, with these sorties to every convention. Signing in
 * takes Accounts, and the sorties are in Sorties: both are made up here.
 */
export async function signInWithSorties(
  page: Page,
  sorties: readonly SortieLine[],
  /** Keeps both answers back until this is done. */
  until: Promise<void> = Promise.resolve(),
) {
  await page.route("**/api/auth/get-session*", async (route) => {
    await until;
    await route.fulfill({
      json: {
        session: { id: "s", userId: "a" },
        user: { id: "a", name: "Aki", email: "aki@example.com", image: null },
      },
    });
  });
  await page.route(RpcAddress, async (route) => {
    const asked = readAsk(route.request().postDataJSON());
    if (Option.isNone(asked)) return route.fallback();
    await until;
    await route.fulfill({
      json: [
        {
          _tag: "Exit",
          requestId: asked.value.id,
          exit: { _tag: "Success", value: sorties },
        },
      ],
    });
  });
}
