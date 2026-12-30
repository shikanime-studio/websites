import {
  handleLength,
  NewHandleSchema,
} from "@shikanime-studio/accounts-sdk/handle";
import { username } from "better-auth/plugins/username";
import { Schema } from "effect";

const canBeChosen = Schema.is(NewHandleSchema);

/**
 * The handle of a person, which Better Auth calls a username. Only the name is
 * used: nobody signs in with it.
 */
export const handlePlugin = () =>
  username({
    // There is one way to write it.
    displayUsername: false,
    minUsernameLength: handleLength.least,
    maxUsernameLength: handleLength.most,
    usernameNormalization: (typed) => typed.trim().toLowerCase(),
    usernameValidator: canBeChosen,
    validationOrder: { username: "post-normalization" },
  });

/**
 * Signing in with a handle and a password, which nobody has, and asking whether
 * a handle is free, which would tell strangers who has an account.
 */
export const closedHandlePaths = [
  "/sign-in/username",
  "/is-username-available",
];
