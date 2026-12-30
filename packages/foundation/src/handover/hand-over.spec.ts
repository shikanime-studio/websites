// @vitest-environment jsdom
import type {
  Handover,
  Outcome,
} from "@shikanime-studio/transfert-sdk/handover";
import type { FileToSend } from "../sending/files";
import { Blob as CloneableBlob } from "node:buffer";
import {
  HandoverRpcs,
  handoverUrl,
  NotKept,
  OutcomeUnknown,
} from "@shikanime-studio/transfert-sdk/handover";
import { Effect, Fiber, Result } from "effect";
import * as fc from "fast-check";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FileUnread } from "../sending/failures";
import { answerPort } from "./answer";
import { askOutcomes, handOver } from "./hand-over";

// That of jsdom goes through no port.
vi.stubGlobal("Blob", CloneableBlob);

const site = "https://transfert.test";

/** Transfert out of sight, which keeps what it is given. */
class Page {
  readonly kept = new Map<string, Handover>();
  readonly outcomes = new Map<string, Outcome>();
  isFull = false;
  opened: string[] = [];
  private readonly fibers: Fiber.Fiber<unknown, unknown>[] = [];

  readonly handlers = HandoverRpcs.toLayer({
    keep: (handover) =>
      Effect.suspend(() => {
        if (this.isFull) return Effect.fail(new NotKept({ cause: "full" }));
        this.kept.set(handover.id, handover);
        return Effect.void;
      }),
    became: ({ id }) => {
      const outcome = this.outcomes.get(id);
      return outcome
        ? Effect.succeed(outcome)
        : Effect.fail(new OutcomeUnknown({ cause: "signed out" }));
    },
  });

  /** Answers each frame that is put in the page, from an origin. */
  readonly watcher = new MutationObserver((changes) => {
    for (const { addedNodes } of changes) {
      for (const node of addedNodes) {
        if (!(node instanceof HTMLIFrameElement)) continue;
        this.opened.push(node.src);
        for (const origin of ["https://other.test", site]) {
          const { port1, port2 } = new MessageChannel();
          if (origin === site) {
            this.fibers.push(Effect.runFork(answerPort(port1, this.handlers)));
          }
          window.dispatchEvent(
            Object.assign(new Event("message"), {
              ...{ origin, source: node.contentWindow, ports: [port2] },
            }),
          );
        }
      }
    }
  });

  constructor() {
    this.watcher.observe(document.body, { childList: true });
  }

  readonly leave = async () => {
    this.watcher.disconnect();
    await Effect.runPromise(Fiber.interruptAll(this.fibers));
  };
}

let pages: Page[] = [];
const newPage = () => {
  const page = new Page();
  pages.push(page);
  return page;
};
afterEach(async () => {
  await Promise.all(pages.map(({ leave }) => leave()));
  pages = [];
});

const contents = fc.array(
  fc.record({
    name: fc.string({ minLength: 1, maxLength: 40 }),
    bytes: fc.uint8Array({ minLength: 1, maxLength: 50 }),
  }),
  { minLength: 1, maxLength: 4 },
);
const said = fc.record({
  title: fc.string({ maxLength: 300 }),
  message: fc.string(),
  back: fc.webPath().map((path) => `/${path.replace(/^[/\\]+/, "")}`),
});

const give = (
  files: readonly FileToSend[],
  words: { title: string; message?: string; back: string },
) =>
  Effect.runPromise(
    Effect.result(handOver({ site, app: "fade", files, ...words }, () => {})),
  );

describe("files that an app hands over", () => {
  it("are all there with what was said of them, at the address it gets", async () => {
    await fc.assert(
      fc.asyncProperty(contents, said, async (contents, said) => {
        const page = newPage();
        const files = contents.map(({ name, bytes }) => ({
          name,
          read: Effect.succeed(new Blob([new Uint8Array(bytes)])),
        }));
        const { id, url } = Result.getOrThrow(await give(files, said));
        expect(url).toBe(handoverUrl(site, id));
        const kept = page.kept.get(id)!;
        expect(kept).toMatchObject({
          ...{ message: said.message, back: said.back },
          title: said.title.slice(0, 200),
        });
        expect(kept.files.map(({ name }) => name)).toEqual(
          contents.map(({ name }) => name),
        );
        expect(page.opened).toEqual([`${site}/handover?app=fade`]);
        // Nothing of it stays in the page of the app.
        expect(document.querySelector("iframe")).toBeNull();
        await page.leave();
      }),
      { numRuns: 20 },
    );
  });

  it("say why they are not there", async () => {
    const page = newPage();
    const words = { title: "", back: "/" };
    const whole = { name: "a", read: Effect.succeed(new Blob(["a"])) };
    const broken = { name: "b", read: Effect.fail("broken") };
    expect(await give([whole, broken], words)).toEqual(
      Result.fail(new FileUnread({ name: "b", cause: "broken" })),
    );
    expect(page.kept.size).toBe(0);
    page.isFull = true;
    expect(Result.getFailure(await give([whole], words))).toMatchObject({
      value: { _tag: "NotKept" },
    });
  });

  it("have an outcome each, except where nobody can say it now", async () => {
    const sent = fc.record({
      ...{
        _tag: fc.constant("Sent" as const),
        id: fc.stringMatching(/^[a-z0-9]{20}$/),
      },
      ...{ expiresAt: fc.nat(), count: fc.nat() },
    });
    const outcome = fc.option(
      fc.oneof(
        ...[sent, fc.constant({ _tag: "Open" as const })],
        fc.constant({ _tag: "Gone" as const }),
      ),
    );
    await fc.assert(
      fc.asyncProperty(
        fc.dictionary(fc.uuid(), outcome, { maxKeys: 4 }),
        async (outcomes) => {
          const page = newPage();
          const known = Object.entries(outcomes).flatMap(([id, outcome]) =>
            outcome ? [[id, outcome] as const] : [],
          );
          for (const [id, outcome] of known) page.outcomes.set(id, outcome);
          const heard = await Effect.runPromise(
            askOutcomes({ site, app: "fade" }, Object.keys(outcomes)),
          );
          expect(new Map(heard)).toEqual(new Map(known));
          await page.leave();
        },
      ),
      { numRuns: 20 },
    );
  });
});
