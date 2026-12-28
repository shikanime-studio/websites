import { SessionMenu } from "@shikanime-studio/app/auth/client";
import { signInPage } from "../../lib/studio";

/** Who is signed in to the studio, in the header of every page. */
export const AccountMenu = () => <SessionMenu signInPage={signInPage} />;
