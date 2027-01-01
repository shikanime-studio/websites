import type { Permission } from "../permission";
import { Schema } from "effect";
import * as fc from "fast-check";
import { Address } from "../permission";

/** One thing to allow, with any address. */
export const anyPermission: fc.Arbitrary<Permission> = fc.oneof(
  fc.constantFrom("look", "know", "edit").map((_tag) => ({ _tag }) as const),
  fc
    .domain()
    .map((address) => address.toLowerCase())
    .filter(Schema.is(Address))
    .map((address) => ({ _tag: "network", address }) as const),
);
