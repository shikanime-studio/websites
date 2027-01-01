import type { Reply, Request, ToldTool } from "@shikanime-studio/mcp";
import type { ToolApp } from "@shikanime-studio/mcp/apps";
import type { Assistant, AssistantOptions } from "./testings/assistant";
import { readFileSync } from "node:fs";
import { developmentSite } from "@shikanime-studio/design/ports";
import { BridgePorts, servePage } from "@shikanime-studio/mcp";
import { appNames, apps } from "@shikanime-studio/mcp/apps";
import { nameOf } from "@shikanime-studio/mcp/names";
import { toldTools } from "@shikanime-studio/mcp/testings/told-tools";
import { Deferred, Effect, Fiber, Schedule, Stream } from "effect";
import * as fc from "fast-check";
import { describe, expect, it, vi } from "vitest";
import { startAccounts } from "./testings/accounts";
import { startApp } from "./testings/app";
import { startAssistant } from "./testings/assistant";
import { layerPage } from "./testings/companion";

/** An assistant app and our tabs, with the real program between them. */

const echo = ({ tool, input, by }: Request) =>
  Effect.succeed<Reply>({ _tag: "answer", value: { tool, input, by } });

interface Tab {
  readonly key: string;
  readonly app?: ToolApp;
  readonly answer?: (request: Request) => Effect.Effect<Reply>;
  readonly tools?: Stream.Stream<readonly ToldTool[]>;
}

/** A tab that is connected once this returns. It looks for the program. */
const openTab = Effect.fnUntraced(function* ({
  key,
  app = "fade",
  answer = echo,
  tools = Stream.empty,
}: Tab) {
  const open = yield* Deferred.make<void>();
  const onOpen = Effect.asVoid(Deferred.succeed(open, undefined));
  const tab = yield* Effect.forEach(
    BridgePorts,
    (port) =>
      servePage({ port, key, onOpen, answer, tools }).pipe(
        Effect.retry({
          while: ({ _tag }) => _tag !== "TurnedAway",
          schedule: Schedule.spaced("50 millis"),
        }),
      ),
    { concurrency: "unbounded" },
  ).pipe(
    Effect.provide(layerPage(developmentSite(app))),
    Effect.flip,
    Effect.forkScoped,
  );
  // A welcome may still be on its way to it when it is asked.
  yield* Effect.raceFirst(Deferred.await(open), Fiber.join(tab));
  return tab;
});

const withAssistant = async <A>(
  use: (assistant: Assistant) => Effect.Effect<A, unknown, never>,
  { app = "fade", ...options }: AssistantOptions & { app?: ToolApp } = {},
) => {
  const assistant = await startAssistant(app, options);
  try {
    return await Effect.runPromise(use(assistant));
  } finally {
    await assistant.stop();
  }
};

const textOf = ({ content }: Awaited<ReturnType<Assistant["call"]>>) =>
  content.map(({ text = "" }) => text).join("\n");

const call = (assistant: Assistant, tool = "list_photos", input?: object) =>
  Effect.promise(() => assistant.call(tool, input));

describe("the program for assistant apps", () => {
  it("gives every question its own answer, in whatever order they come", () =>
    withAssistant((assistant) =>
      Effect.gen(function* () {
        yield* openTab({
          key: assistant.key,
          answer: (request) =>
            Effect.delay(echo(request), Math.floor(Math.random() * 5)),
        });
        const asked = fc.array(fc.dictionary(fc.string(), fc.jsonValue()), {
          minLength: 1,
          maxLength: 8,
        });
        yield* Effect.promise(() =>
          fc.assert(
            fc.asyncProperty(asked, async (inputs) => {
              const answers = await Promise.all(
                inputs.map((input) => assistant.call("list_photos", input)),
              );
              const expected = inputs.map((input) => ({
                ...{ tool: "list_photos", by: "Claude" },
                input: JSON.parse(JSON.stringify(input)) as unknown,
              }));
              expect(
                answers.map(({ structuredContent }) => structuredContent),
              ).toEqual(expected);
            }),
            { numRuns: 30 },
          ),
        );
      }).pipe(Effect.scoped),
    ));

  it("asks each app its own questions, however many are open", () =>
    withAssistant((assistant) =>
      Effect.gen(function* () {
        for (const app of appNames) {
          yield* openTab({
            ...{ key: assistant.key, app },
            answer: () =>
              Effect.succeed({ _tag: "answer", value: { from: app } }),
          });
        }
        for (const app of appNames) {
          const [tool = ""] = Object.keys(apps[app].tools);
          const answer = yield* Effect.promise(() =>
            assistant.callIn(app, tool),
          );
          expect(answer.structuredContent).toEqual({ from: app });
        }
      }).pipe(Effect.scoped),
    ));

  it("shows a picture first, and passes on why an app can't", () =>
    withAssistant((assistant) =>
      Effect.gen(function* () {
        const image = { data: "AAEC", mimeType: "image/jpeg" };
        const replies: Reply[] = [
          { _tag: "answer", value: { photo: "a.jpg" }, image },
          { _tag: "failure", message: "No folder is open." },
        ];
        yield* openTab({
          key: assistant.key,
          answer: () => Effect.sync(() => replies.shift()!),
        });
        const { content } = yield* call(assistant, "view_photo");
        expect(content).toEqual([
          { type: "image", ...image },
          { type: "text", text: '{"photo":"a.jpg"}' },
        ]);
        const failed = yield* call(assistant);
        expect(failed.isError).toBe(true);
        expect(textOf(failed)).toBe("No folder is open.");
      }).pipe(Effect.scoped),
    ));

  it("turns the tab of another person away, and never asks it anything", () =>
    withAssistant((assistant) =>
      Effect.gen(function* () {
        const asked: Request[] = [];
        const other = yield* openTab({
          key: "f".repeat(64),
          answer: (request) => {
            asked.push(request);
            return echo(request);
          },
        });
        expect(yield* Fiber.join(other)).toMatchObject({
          reason: "otherPerson",
        });
        expect(textOf(yield* call(assistant))).toContain("another account");
        expect(asked).toEqual([]);
        // The tab of the same person is welcome all the same.
        yield* openTab({ key: assistant.key });
        expect((yield* call(assistant)).isError).toBe(false);
      }).pipe(Effect.scoped),
    ));

  it("asks the tab that connected last, and tells the one before", () =>
    withAssistant((assistant) =>
      Effect.gen(function* () {
        const say = (value: object) => () =>
          Effect.succeed<Reply>({ _tag: "answer", value });
        const { key } = assistant;
        const first = yield* openTab({ key, answer: say({ tab: 1 }) });
        yield* openTab({ key, answer: say({ tab: 2 }) });
        expect(yield* Fiber.join(first)).toMatchObject({ reason: "replaced" });
        const { structuredContent } = yield* call(assistant);
        expect(structuredContent).toEqual({ tab: 2 });
      }).pipe(Effect.scoped),
    ));

  it("waits for an answer as long as it was told, and no longer", () =>
    withAssistant(
      (assistant) =>
        Effect.gen(function* () {
          const { key } = assistant;
          yield* openTab({ key, answer: () => Effect.never });
          expect(textOf(yield* call(assistant))).toContain("took too long");
        }).pipe(Effect.scoped),
      { settings: { STUDIO_ANSWER_TIME: "50 millis" } },
    ));

  it("does not wait for a tab that closed", () =>
    withAssistant((assistant) =>
      Effect.gen(function* () {
        const asked = yield* Deferred.make<void>();
        const answer = yield* Effect.scoped(
          Effect.gen(function* () {
            yield* openTab({
              key: assistant.key,
              answer: () =>
                Effect.andThen(
                  Deferred.succeed(asked, undefined),
                  Effect.never,
                ),
            });
            const waiting = yield* Effect.forkDetach(call(assistant));
            yield* Deferred.await(asked);
            return waiting;
          }),
        );
        expect(textOf(yield* Fiber.join(answer))).toContain("is not open");
      }),
    ));

  it("offers what the tab adds, and only that, after each change", () =>
    withAssistant((assistant) =>
      Effect.gen(function* () {
        const offered = () => Effect.promise(() => assistant.offered());
        const known = yield* offered();
        const lists = yield* Effect.promise(() =>
          fc.sample(toldTools, { numRuns: 8 }),
        );
        for (const list of lists) {
          // One that takes the name of a tool of the program is left out.
          const taken = list.slice(0, 1).map((tool) => ({
            ...{ ...tool, name: "edit_photo" },
          }));
          yield* openTab({
            key: assistant.key,
            tools: Stream.make([...list, ...taken]),
          });
          const names = list.map(({ name }) => nameOf("fade", name));
          yield* Effect.promise(() =>
            vi.waitFor(async () => {
              expect([...(await assistant.offered())].sort()).toEqual(
                [...known, ...names].sort(),
              );
            }),
          );
        }
        // Each change that is one was told too.
        expect(assistant.changes()).toBeGreaterThan(0);
      }).pipe(Effect.scoped),
    ));
});

/** Goes through the page that the program names, as a browser would. */
const signIn = async (link: string) => {
  let at: string | null = link;
  for (let step = 0; step < 3 && at !== null; step++) {
    const answer: Response = await fetch(at, { redirect: "manual" });
    at = answer.headers.get("location");
  }
  return at;
};

const linkIn = (text: string) => /http:\/\/127\.0\.0\.1:\d+\S*/.exec(text)?.[0];

describe("signing in from an assistant app", () => {
  it("leads on to the app, and then works online until taken back", async () => {
    const accounts = await startAccounts();
    const app = await startApp(accounts);
    const read = (file: string): unknown =>
      JSON.parse(readFileSync(file, "utf8"));
    await withAssistant(
      (assistant) =>
        Effect.promise(async () => {
          const first = textOf(await assistant.call("list_photos"));
          // However often it is asked for, there is one page.
          expect(textOf(await assistant.call("list_photos"))).toBe(first);
          expect(await signIn(linkIn(first) ?? "")).toBe(
            `${app.site}/settings?section=assistant#computer`,
          );
          const { key } = accounts;
          expect(read(assistant.kept)).toEqual({
            ...{ key, renewal: accounts.renewal() },
          });

          // No tab is on this computer, so the address of the app is asked.
          const all = Array.from({ length: 5 }, () =>
            assistant.call("view_photo", { photo: "é.jpg" }),
          );
          for (const { structuredContent } of await Promise.all(all)) {
            expect(structuredContent).toEqual({
              ...{ tool: "view_photo", by: "Claude" },
              input: { photo: "é.jpg" },
            });
          }
          expect(accounts.renewals()).toBe(1);
          expect(read(assistant.kept)).toEqual({
            ...{ key, renewal: accounts.renewal() },
          });

          app.close();
          const closed = await assistant.call("list_photos");
          expect(textOf(closed)).toContain("is not open");
        }),
      {
        isSignedIn: false,
        settings: { STUDIO_ACCOUNTS: accounts.site, STUDIO_FADE: app.site },
      },
    );
    await app.stop();
    await accounts.stop();
  });

  it("asks for another sign-in once the access is taken back", async () => {
    const accounts = await startAccounts();
    await withAssistant(
      (assistant) =>
        Effect.promise(async () => {
          const link = linkIn(textOf(await assistant.call("list_photos")));
          await signIn(link ?? "");
          accounts.takeBack();
          const ended = textOf(await assistant.call("list_photos"));
          expect(ended).toContain("sign in again");
          // A tab on this computer may still know the key.
          expect(JSON.parse(readFileSync(assistant.kept, "utf8"))).toEqual({
            ...{ key: accounts.key, renewal: null },
          });
          expect(linkIn(ended)).not.toBe(link);
          await signIn(linkIn(ended) ?? "");
          const closed = await assistant.call("list_photos");
          expect(textOf(closed)).toContain("is not open");
        }),
      {
        isSignedIn: false,
        settings: { STUDIO_ACCOUNTS: accounts.site },
      },
    );
    await accounts.stop();
  });
});
