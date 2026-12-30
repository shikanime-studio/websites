import { loggedAnswer } from "@shikanime-studio/foundation/logged-answer";
import { createMiddleware, createStart } from "@tanstack/react-start";
import { telemetry } from "./lib/telemetry";

const logged = createMiddleware().server(({ next, request }) =>
  loggedAnswer(request, telemetry, next),
);

/** What goes around every request, whichever route answers it. */
export const startInstance = createStart(() => ({
  requestMiddleware: [logged],
}));
