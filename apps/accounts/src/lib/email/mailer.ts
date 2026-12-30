import { Mailer } from "@shikanime-studio/email";
import { env } from "cloudflare:workers";

/** What sends the emails of Accounts, or nothing while there is no service. */
export const mailer = () => env.EMAIL && Mailer.layerCloudflare(env.EMAIL);
