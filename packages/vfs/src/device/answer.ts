import type { WebSocketLike } from "effect/socket/Socket";
import type { Vfs } from "../vfs";
import { inParts } from "../parts";
import { answerSocket } from "./answer-socket";
import { deviceCalls, DeviceRoot, layerDeviceSerialization } from "./contract";

const KiB = 1024;
/** Bytes that are sent before the other side has to say that it has them. */
const ReadSize = 512 * KiB;

/**
 * Lets another device read a place, for as long as the socket between them is
 * open.
 */
export const answerDevice = (
  socket: WebSocketLike,
  place: typeof Vfs.Service,
) => {
  const own = (id: string) => (id === DeviceRoot ? place.root : id);
  return answerSocket({
    socket,
    group: deviceCalls,
    handlers: deviceCalls.toLayer({
      list: ({ id }) => place.list(own(id)),
      stat: ({ id }) => place.stat(own(id)),
      read: ({ id, part }) => inParts(place.read(own(id), part), ReadSize),
    }),
    serialization: layerDeviceSerialization,
  });
};
