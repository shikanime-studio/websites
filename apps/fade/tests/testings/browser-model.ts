import type { BrowserContext, Page } from "@playwright/test";

/** The model that Chrome can bring, played by the test: no build here has it. */

export interface Answer {
  readonly calls: ReadonlyArray<{
    readonly tool: string;
    readonly input: Readonly<Record<string, unknown>>;
  }>;
  readonly say: string;
}

interface Script {
  readonly state: "available" | "downloadable";
  /** Said one after the other. After the last one it thinks forever. */
  readonly answers: ReadonlyArray<Answer>;
}

/** Some builds have a model to download. From the next page on, not this one. */
export const takeModel = (page: Page | BrowserContext) =>
  page.addInitScript(() => {
    Reflect.deleteProperty(globalThis, "LanguageModel");
  });

/** From the next page on, the browser has a model that answers so. */
export const giveModel = (page: Page, script: Script) =>
  page.addInitScript(({ state, answers }) => {
    let now = state;
    let said = 0;
    const thinking = (signal: AbortSignal) =>
      new Promise<string>((_, reject) => {
        signal.addEventListener("abort", () => reject(signal.reason));
      });
    Object.assign(globalThis, {
      LanguageModel: {
        availability: async () => now,
        create: async ({
          monitor,
        }: {
          monitor?: (target: EventTarget) => void;
        }) => {
          if (now === "downloadable") {
            const target = new EventTarget();
            monitor?.(target);
            for (const loaded of [0, 0.5, 1]) {
              target.dispatchEvent(
                Object.assign(new Event("downloadprogress"), { loaded }),
              );
              await new Promise((done) => setTimeout(done, 300));
            }
            now = "available";
          }
          return {
            destroy: () => {},
            prompt: async (_: string, { signal }: { signal: AbortSignal }) => {
              const answer = answers[said++];
              return answer ? JSON.stringify(answer) : await thinking(signal);
            },
          };
        },
      },
    });
  }, script);
