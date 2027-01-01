import type { Option } from "effect";
import { Schema } from "effect";

/**
 * What a module can get at only once a person allowed it. Drawing, keeping its
 * own settings and showing a panel are not among them: those are always fine.
 */

const Host = /^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z][a-z0-9-]*$/;

/** A name on the internet, such as `api.example.com`, and nothing around it. */
export const Address = Schema.String.check(
  Schema.isPattern(Host),
  Schema.isMaxLength(253),
);

/** One thing to allow. Each address is one of its own. */
export const Capability = Schema.Union([
  /** See the photo. */
  Schema.TaggedStruct("look", {}),
  /** Read its name, its dates, where it was taken and its stars. */
  Schema.TaggedStruct("know", {}),
  /** Change how it is edited. */
  Schema.TaggedStruct("edit", {}),
  /** Send to, and read from, one address. */
  Schema.TaggedStruct("network", { address: Address }),
]);
export type Capability = typeof Capability.Type;

const network = "network:";

/** Tells one from another, also once it is stored. */
export const keyOf = (capability: Capability): string =>
  capability._tag === "network"
    ? `${network}${capability.address}`
    : capability._tag;

/** The one with this key, if there can be one. */
export const fromKey = (key: string): Option.Option<Capability> =>
  Schema.decodeUnknownOption(Capability)(
    key.startsWith(network)
      ? { _tag: "network", address: key.slice(network.length) }
      : { _tag: key },
  );

/** What tells something of a photo. */
const isPrivate = ({ _tag }: Capability): boolean =>
  _tag === "look" || _tag === "know";

/** What leads out of the app. */
const isWayOut = ({ _tag }: Capability): boolean => _tag === "network";

/** What a module can send, and where to, once it has both. */
export interface Leak {
  readonly what: Capability;
  readonly where: Capability;
}

/**
 * What becomes possible only with the one that is asked for now. Seeing a photo
 * and reaching an address are harmless alone, and together send the photo away.
 */
export const leaksWith = (
  asked: Capability,
  allowed: ReadonlyArray<Capability>,
): ReadonlyArray<Leak> => {
  if (isPrivate(asked)) {
    return allowed.filter(isWayOut).map((where) => ({ what: asked, where }));
  }
  return isWayOut(asked)
    ? allowed.filter(isPrivate).map((what) => ({ what, where: asked }))
    : [];
};
