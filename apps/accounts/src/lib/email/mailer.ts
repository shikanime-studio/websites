import { Mailer } from "@shikanime-studio/email";
import { env } from "cloudflare:workers";

/** What sends the emails of Accounts. */
export const mailer = () => Mailer.layerCloudflare(env.EMAIL);
