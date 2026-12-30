import type { AstroIntegration } from "astro";
import { fileURLToPath } from "node:url";
import { writeWorker } from "#build";

const register = fileURLToPath(new URL("register.ts", import.meta.url));

/** Opens a site made of Astro pages without a connection. */
export default function offline(): AstroIntegration {
  return {
    name: "@shikanime-studio/offline",
    hooks: {
      "astro:config:setup": ({ injectScript }) => {
        injectScript(
          "page",
          `import { registerWorker } from ${JSON.stringify(register)};
          registerWorker();`,
        );
      },
      "astro:build:done": ({ dir }) => writeWorker(fileURLToPath(dir), false),
    },
  };
}
