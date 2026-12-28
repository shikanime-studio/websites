import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { useStudioWords } from "@shikanime-studio/design/i18n";
import { useLocation } from "@tanstack/react-router";
import { failureCode } from "../../failure-code";

/** Where someone ends up who called a sign-in off, or whose sign-in failed. */
export function SignInFailed() {
  const words = useStudioWords();
  const code = failureCode(useLocation().search);
  const isCalledOff = code === "access_denied";
  return (
    <div className="studio-shell studio-shell--narrow flex flex-col py-20 sm:py-28">
      <Card padding={6}>
        <div className="flex flex-col items-center gap-4 text-center">
          <Heading level={1} type="display-3">
            {isCalledOff ? words.signInCalledOff : words.signInFailed}
          </Heading>
          <Text color="secondary">
            {isCalledOff ? words.signInCalledOffBody : words.signInFailedBody}
          </Text>
          <Button href="/" label={words.goBack} variant="primary" />
          {code !== undefined && !isCalledOff && (
            <Text color="secondary" size="sm">
              {`${words.errorCode} ${code}`}
            </Text>
          )}
        </div>
      </Card>
    </div>
  );
}
