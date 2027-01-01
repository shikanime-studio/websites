import type { Device, DeviceId } from "@shikanime-studio/vfs/device";
import type { WebSocketLike } from "effect/socket/Socket";
import { answerRpc } from "@shikanime-studio/sdk/rpc-server";
import { refusalOfSocket } from "@shikanime-studio/std/web-socket";
import {
  DeviceSchema,
  Heartbeat,
  layerRoom,
  roomCalls,
} from "@shikanime-studio/vfs/device";
// eslint-disable-next-line platform/host-import -- The room is a part of the host.
import { DurableObject } from "cloudflare:workers";
import { Effect, Layer, Option, Schema } from "effect";
import { deviceRoomOf } from "../../platform";
import { identity } from "../auth";
import { decided } from "../decided";
import { devicesPolicy } from "../policy";
import { telemetry } from "../telemetry";
import { deviceAt, DevicesPath } from "./device-address";

const readDevice = Schema.decodeUnknownOption(DeviceSchema);
/** Kept with the socket, as the rest is forgotten while the room sleeps. */
const deviceOf = (socket: WebSocket): Option.Option<Device> =>
  readDevice(socket.deserializeAttachment());

/** What came for a socket while one question to its device is open. */
class Line extends EventTarget implements WebSocketLike {
  readonly readyState = 1;
  readonly #socket: WebSocket;

  constructor(socket: WebSocket) {
    super();
    this.#socket = socket;
  }

  send(data: string | Uint8Array<ArrayBuffer>) {
    this.#socket.send(data);
  }

  /** The socket stays open for the next question. */
  close() {}

  hear(data: ArrayBuffer | string) {
    this.dispatchEvent(new MessageEvent("message", { data }));
  }

  end() {
    this.dispatchEvent(
      Object.assign(new Event("close"), { code: 1006, reason: "" }),
    );
  }
}

/**
 * Where the devices of one person find each other. It passes on how to reach
 * one, and never sees a file.
 *
 * It keeps nothing, and sleeps while nobody asks: an object that is awake for a
 * day would use most of what the free plan gives to all apps together. The
 * platform holds the sockets meanwhile, and answers their heartbeat.
 */
export class DeviceRoom extends DurableObject {
  readonly #lines = new Map<WebSocket, Set<Line>>();

  constructor(state: DurableObjectState, bindings: Cloudflare.Env) {
    super(state, bindings);
    state.setWebSocketAutoResponse(
      new WebSocketRequestResponsePair(Heartbeat, Heartbeat),
    );
  }

  override async fetch(request: Request): Promise<Response> {
    if (request.headers.get("upgrade") !== null) return this.#open(request);
    const room = layerRoom({
      devices: () => Array.from(this.#doors().values(), ({ device }) => device),
      socketOf: (id) => this.#lineTo(id),
    });
    return answerRpc(roomCalls, Layer.provide(room, telemetry), request);
  }

  async #open(request: Request): Promise<Response> {
    const device = Option.getOrNull(deviceAt(request.url));
    if (!device) return new Response(null, { status: 400 });
    const { mostDevices } = await Effect.runPromise(decided(devicesPolicy));
    if (this.ctx.getWebSockets().length >= mostDevices) {
      return new Response(null, { status: 503 });
    }
    const { 0: page, 1: socket } = new WebSocketPair();
    this.ctx.acceptWebSocket(socket);
    socket.serializeAttachment(device);
    return new Response(null, { status: 101, webSocket: page });
  }

  /** The devices by their id. Of two tabs, the one that came last. */
  #doors() {
    const doors = new Map<DeviceId, { device: Device; socket: WebSocket }>();
    for (const socket of this.ctx.getWebSockets()) {
      const device = Option.getOrNull(deviceOf(socket));
      if (device && socket.readyState === WebSocket.OPEN) {
        doors.set(device.id, { device, socket });
      }
    }
    return doors;
  }

  readonly #lineTo = (id: DeviceId) =>
    Effect.gen({ self: this }, function* () {
      const socket = this.#doors().get(id)?.socket;
      if (!socket) return Option.none();
      const lines = this.#lines.get(socket) ?? new Set();
      this.#lines.set(socket, lines);
      const line = yield* Effect.acquireRelease(
        Effect.sync(() => new Line(socket)),
        (line) => Effect.sync(() => lines.delete(line)),
      );
      lines.add(line);
      return Option.some(line);
    });

  override webSocketMessage(socket: WebSocket, data: ArrayBuffer | string) {
    for (const line of this.#lines.get(socket) ?? []) line.hear(data);
  }

  override webSocketClose(socket: WebSocket) {
    for (const line of this.#lines.get(socket) ?? []) line.end();
    this.#lines.delete(socket);
  }

  override webSocketError(socket: WebSocket) {
    this.webSocketClose(socket);
  }
}

/**
 * Brings a page to the room of who is signed in, or gives null if that is not
 * asked.
 */
export async function answerDevices(
  request: Request,
): Promise<Response | null> {
  if (new URL(request.url).pathname !== DevicesPath) return null;
  const isSocket = request.method === "GET";
  const refusal = isSocket ? refusalOfSocket(request) : null;
  if (refusal) return refusal;
  const user = await identity.userOf(request.headers);
  if (!user) return new Response("Not signed in", { status: 401 });
  return deviceRoomOf(user.id).fetch(request);
}
