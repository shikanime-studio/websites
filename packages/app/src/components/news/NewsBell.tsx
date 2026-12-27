import type { SiteName } from "../../site";
import { useStudioUser } from "../../auth/use-session";
import { NewsMenu } from "./NewsMenu";

/** What every app of the studio told who is signed in, in every app. */
export function NewsBell(props: {
  accountsSite: string;
  /** The app around, whose own pages open without loading it again. */
  app: SiteName;
}) {
  const user = useStudioUser();
  return user ? <NewsMenu {...props} email={user.email} /> : null;
}
