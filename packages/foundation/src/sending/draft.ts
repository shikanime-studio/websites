import type {
  Details,
  Lifetime,
} from "@shikanime-studio/transfert-sdk/details";
import type { Recipients } from "./recipients";
import {
  MIN_PASSWORD_LENGTH,
  USUAL_LIFETIME,
} from "@shikanime-studio/transfert-sdk/details";
import { areWrong, noRecipients } from "./recipients";

/** What is written of a link, as long as it is not sent or saved. */
export interface Draft {
  readonly title: string;
  readonly message: string;
  /** Empty for none. */
  readonly password: string;
  /** Null to leave the end where it is. */
  readonly days: Lifetime | null;
  /** Who gets it by email. */
  readonly recipients: Recipients;
}

export const noDraft: Draft = {
  title: "",
  message: "",
  password: "",
  days: USUAL_LIFETIME,
  recipients: noRecipients,
};

/** A password was begun that is not long enough to be one. */
export const isPasswordShort = ({ password }: Draft): boolean =>
  password.length > 0 && password.length < MIN_PASSWORD_LENGTH;

/** Whether a link can be made of it as it is. */
export const isReady = (draft: Draft): boolean =>
  !isPasswordShort(draft) && !areWrong(draft.recipients);

/** What is said of a new link. */
export const detailsOf = ({
  title,
  message,
  password,
  days,
}: Draft): Details => ({
  title: title.trim(),
  message: message.trim(),
  password: password || null,
  days: days ?? USUAL_LIFETIME,
});
