import type { SiteName } from "@shikanime-studio/sdk/site";
import { useStudioUser } from "../../auth/use-session";
import { NewsMenu } from "./NewsMenu";
import { NewsMissing } from "./NewsMissing";
import { NewsPopover } from "./NewsPopover";

/**
 * What every app of the studio told, in every app. The bell is there for
 * everyone, and tells who is not signed in what it is for.
 */
export function NewsBell(props: {
  accountsSite: string;
  /** The app around, whose own pages open without loading it again. */
  app: SiteName;
  /** Where they sign in, when the app has a page for it. Null when on it. */
  signInPage: string | null | undefined;
}) {
  const user = useStudioUser();
  return user ? (
    <NewsMenu {...props} email={user.email} />
  ) : (
    <NewsPopover>
      <NewsMissing
        signInPage={props.signInPage}
        state={user === null ? "signedOut" : "reading"}
      />
    </NewsPopover>
  );
}
