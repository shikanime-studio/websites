import type {
  Program,
  ProgramOptions,
} from "@shikanime-studio/companion/testings/program";
import type { Server } from "node:net";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { createServer } from "node:net";
import { test as base } from "@playwright/test";
import { startProgram } from "@shikanime-studio/companion/testings/program";

/** The program on the person's computer, for tests that start and stop it. */
export interface Companion {
  readonly start: (
    installed: Parameters<typeof startProgram>[0],
    options?: Omit<ProgramOptions, "secret">,
  ) => Promise<void>;
  readonly stop: () => Promise<void>;
}

/** Whoever listens here has the program. It is beside the port of that. */
const Turn = { host: "127.0.0.1", port: 47830 };
const Often = 200;

/** Waits for the tests that run at once: the page knows a single port. */
async function takeTurn(): Promise<Server> {
  while (true) {
    const server = createServer();
    const isTaken = once(server, "listening").then(
      () => false,
      () => true,
    );
    server.listen(Turn);
    if (!(await isTaken)) return server;
    await new Promise((resolve) => setTimeout(resolve, Often));
  }
}

export const test = base.extend<{ companion: Companion }>({
  companion: [
    async ({ context }, use) => {
      const turn = await takeTurn();
      const secret = randomBytes(32).toString("hex");
      await context.addInitScript((key) => {
        localStorage.setItem("studio-local-key", JSON.stringify(key));
      }, secret);
      let program: Program | undefined;
      const stop = async () => {
        await program?.stop();
        program = undefined;
      };
      await use({
        start: async (installed, options) => {
          program = await startProgram(installed, { ...options, secret });
        },
        stop,
      });
      await stop();
      turn.close();
    },
    { auto: true, timeout: 900_000 },
  ],
});
