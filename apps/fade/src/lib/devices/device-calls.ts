import { studioRpc } from "@shikanime-studio/sdk/rpc-client";
import { Unavailable } from "@shikanime-studio/vfs";
import { roomCalls } from "@shikanime-studio/vfs/device";
import { Effect, Layer } from "effect";
import { RpcClientError } from "effect/rpc/RpcClientError";
import { DevicesPath } from "./device-address";

const { call } = studioRpc(
  "fade/Devices",
  roomCalls,
  (): typeof fetch => (input, init) => fetch(input, init),
  Layer.empty,
  DevicesPath,
);

type Room = Parameters<Parameters<typeof call>[0]>[0];

/**
 * Asks the room of who is signed in. Only pages do, and never the server. When
 * it does not answer, the devices behind it are away.
 */
export const askRoom = <A, E>(
  use: (room: Room) => Effect.Effect<A, E | RpcClientError>,
): Effect.Effect<A, E | Unavailable> =>
  Effect.mapError(call(use), (error) =>
    error instanceof RpcClientError
      ? new Unavailable({ message: String(error) })
      : error,
  );
