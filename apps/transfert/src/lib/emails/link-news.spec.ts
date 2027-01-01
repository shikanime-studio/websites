import type { HolderTold, ToldNews } from "@shikanime-studio/accounts-sdk/news";
import type { Platform } from "../../testings/platform";
import { HolderTold as Told } from "@shikanime-studio/accounts-sdk/news";
import { Newsroom } from "@shikanime-studio/accounts-sdk/newsroom";
import { Mailer } from "@shikanime-studio/email";
import { AppAway } from "@shikanime-studio/sdk/ask";
import { addressesIn } from "@shikanime-studio/transfert-sdk/recipients";
import { Effect, Layer } from "effect";
import * as fc from "fast-check";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { newLink, newSender } from "../../testings/links";
import { startPlatform } from "../../testings/platform";
import { usualEmails } from "../../testings/policy";
import { sentTransfers } from "../transfer-store";
import { emailLink } from "./link-email";

/** Telling people of links by their handle, with Cloudflare's own database. */

vi.setConfig({ testTimeout: 30_000 });
const runs = { numRuns: 20 };

let platform: Platform;
beforeAll(async () => {
  platform = await startPlatform();
}, 60_000);
afterAll(() => platform.dispose());

const handles = fc.uniqueArray(fc.stringMatching(/^[a-z0-9-]{2,20}$/), {
  minLength: 1,
  maxLength: 6,
});
const addressesOf = (handles: readonly string[]) =>
  addressesIn(handles.map((one) => `@${one}`).join(" ")).addresses;

type Answer = HolderTold | "away";

/** Accounts, which answers as it is told for each handle. */
function accounts(answers: ReadonlyMap<string, Answer>) {
  const told: { handle: string; news: ToldNews }[] = [];
  const emailed: string[] = [];
  const layer = Layer.merge(
    Layer.succeed(Newsroom, {
      tell: () => Effect.void,
      tellHolder: (handle, news) =>
        Effect.suspend(() => {
          const answer = answers.get(handle) ?? "told";
          if (answer === "away") return new AppAway({ cause: "told to" });
          if (answer === "told") told.push({ handle, news });
          return Effect.succeed(answer);
        }),
    }),
    Layer.succeed(Mailer.Mailer, {
      send: ({ to }) =>
        Effect.sync(() => {
          emailed.push(to);
        }),
    }),
  );
  return { told, emailed, layer };
}

const outcomes = {
  told: "sent",
  muted: "refused",
  nobody: "nobody",
  away: "unavailable",
} as const satisfies Record<Answer, string>;

const send = async (
  sender: Awaited<ReturnType<typeof newSender>>,
  { db, link }: Awaited<ReturnType<typeof newLink>>,
  to: ReturnType<typeof addressesOf>,
  policy = usualEmails,
  layer:
    | ReturnType<typeof accounts>["layer"]
    | Layer.Layer<never> = Layer.empty,
) =>
  Effect.runPromise(
    emailLink(
      db,
      { site: "https://transfert.test", sender, link, language: "en" },
      to,
      policy,
    ).pipe(Effect.provide(layer)),
  );

describe("a link for who has a handle", () => {
  it("says how it went for each, and what failed can go later", async () => {
    await fc.assert(
      fc.asyncProperty(
        handles,
        fc.array(fc.constantFrom(...Told.literals, "away" as const), {
          minLength: 6,
          maxLength: 6,
        }),
        fc.option(fc.stringMatching(/^secret-[A-Z0-9]{12}$/)),
        async (handles, answers, password) => {
          const sender = await newSender(platform);
          const made = await newLink(platform, sender, {
            ...{ title: "Photos", message: "", days: 7 },
            password,
          });
          const to = addressesOf(handles);
          const service = accounts(
            new Map(handles.map((one, at) => [one, answers[at]!])),
          );
          const expected = to.map((address, at) => ({
            address,
            outcome: outcomes[answers[at]!],
          }));
          const first = () =>
            send(sender, made, to, usualEmails, service.layer);
          expect(await first()).toEqual(expected);
          // Who was told is not told again.
          expect(await first()).toEqual(expected);
          const isTold = (_: string, at: number) => answers[at] === "told";
          expect(service.told.map(({ handle }) => handle).sort()).toEqual(
            handles.filter(isTold).sort(),
          );
          expect(service.emailed).toEqual([]);
          for (const { news } of service.told) {
            expect(news.path).toBe(`/t/${made.link.transfer.id}`);
            expect(news.words.en.title).toContain(sender.name);
            expect(news.words.en.body).toContain("Photos");
            const said = JSON.stringify(news);
            expect(said).not.toContain(sender.email);
            if (password) expect(said).not.toContain(password);
          }

          const later = accounts(new Map());
          await send(sender, made, to, usualEmails, later.layer);
          expect(later.told).toHaveLength(
            handles.filter((one, at) => !isTold(one, at)).length,
          );
          const [row] = await sentTransfers(made.db, sender.person);
          expect(
            row?.recipients.map(({ address, outcome }) => ({
              address,
              outcome,
            })),
          ).toEqual(
            [...to].sort().map((address) => ({ address, outcome: "sent" })),
          );
        },
      ),
      runs,
    );
  });

  it("counts for the day as an email does", async () => {
    await fc.assert(
      fc.asyncProperty(handles, fc.nat(6), async (handles, mostEmails) => {
        const sender = await newSender(platform);
        const made = await newLink(platform, sender);
        const to = [
          ...addressesOf(handles),
          ...addressesIn("aya@example.com, tom@example.com").addresses,
        ];
        const { told, emailed, layer } = accounts(new Map());
        const policy = { ...usualEmails, mostEmails };
        const all = await send(sender, made, to, policy, layer);
        const sent = Math.min(mostEmails, to.length);
        expect(told.length + emailed.length).toBe(sent);
        expect(all.filter(({ outcome }) => outcome === "tooMany")).toHaveLength(
          to.length - sent,
        );
      }),
      runs,
    );
  });

  it("can go later when nothing reaches Accounts", async () => {
    await fc.assert(
      fc.asyncProperty(handles, async (handles) => {
        const sender = await newSender(platform);
        const made = await newLink(platform, sender);
        const to = addressesOf(handles);
        expect(await send(sender, made, to)).toEqual(
          to.map((address) => ({ address, outcome: "unavailable" })),
        );
      }),
      runs,
    );
  });
});
