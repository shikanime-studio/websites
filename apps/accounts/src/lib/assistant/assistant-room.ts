import { hostRoom } from "@shikanime-studio/foundation/assistant/room";
import { answerAssistants } from "@shikanime-studio/foundation/assistant/server";
// eslint-disable-next-line platform/host-import -- The room is a part of the host.
import { DurableObject } from "cloudflare:workers";
import { assistantRoomOf } from "../../platform";
import { createAuth, identity } from "../auth";
import { SITE } from "../config";
import { telemetry } from "../telemetry";

/** Where assistants elsewhere and the open tab of one person meet. */
export class AssistantRoom extends DurableObject {
  readonly #room = hostRoom(this.ctx, {
    app: "accounts",
    site: SITE,
    telemetry,
  });

  override fetch(request: Request) {
    return this.#room.fetch(request);
  }

  override webSocketMessage(socket: WebSocket, data: ArrayBuffer | string) {
    return this.#room.hear(socket, data);
  }

  override webSocketClose(socket: WebSocket) {
    return this.#room.leave(socket);
  }

  override webSocketError(socket: WebSocket) {
    return this.#room.leave(socket);
  }
}

const options = {
  app: "accounts",
  site: SITE,
  accountsSite: SITE,
  // A deployed Worker can't reach itself through its own address.
  keys: () => createAuth().api.getJwks(),
  personOf: async (headers) => (await identity.userOf(headers))?.id ?? null,
  roomOf: assistantRoomOf,
  telemetry,
} satisfies Parameters<typeof answerAssistants>[1];

/** Answers what has to do with assistants, and gives null for all else. */
export const answerAssistant = (request: Request) =>
  answerAssistants(request, options);
