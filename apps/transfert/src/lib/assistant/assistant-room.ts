import { hostRoom } from "@shikanime-studio/foundation/assistant/room";
import { answerAssistants } from "@shikanime-studio/foundation/assistant/server";
import { accountsIdsOf } from "@shikanime-studio/foundation/news/teller";
// eslint-disable-next-line platform/host-import -- The room is a part of the host.
import { DurableObject } from "cloudflare:workers";
import { assistantRoomOf, openDatabase } from "../../platform";
import { accounts } from "../../schema";
import { identity } from "../auth";
import { ACCOUNTS_SITE, SITE } from "../config";
import { telemetry } from "../telemetry";

/** Where assistants elsewhere and the open tab of one person meet. */
export class AssistantRoom extends DurableObject {
  readonly #room = hostRoom(this.ctx, {
    app: "transfert",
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
  app: "transfert",
  site: SITE,
  accountsSite: ACCOUNTS_SITE,
  personOf: async (headers) => {
    const user = await identity.userOf(headers);
    if (!user) return null;
    const [person] = await accountsIdsOf(openDatabase(), accounts, [user.id]);
    return person ?? null;
  },
  roomOf: assistantRoomOf,
  telemetry,
} satisfies Parameters<typeof answerAssistants>[1];

/** Answers what has to do with assistants, and gives null for all else. */
export const answerAssistant = (request: Request) =>
  answerAssistants(request, options);
