import {
  cookieNames,
  endedCookie,
  studioCookie,
  valueInCookie,
} from "../cookie";

/** What someone can answer when asked whether their visits may be recorded. */
export const measuringAnswers = ["no", "yes"] as const;

/** `unasked` is as good as no: nothing is recorded until someone agrees. */
export type Measuring = (typeof measuringAnswers)[number] | "unasked";

/** Every app of the studio reads the answer from here. */
export const measuringCookieName = "studio-measuring";

export function measuringOf(
  text: string,
): (typeof measuringAnswers)[number] | undefined {
  return measuringAnswers.find((answer) => answer === text);
}

/** The answer given in any of the apps, from a `Cookie` header. */
export function measuringInCookie(header: string) {
  return measuringOf(valueInCookie(measuringCookieName, header) ?? "");
}

type Place = Parameters<typeof studioCookie>[2];

/** The cookie that keeps the answer. */
export function measuringCookie(
  answer: (typeof measuringAnswers)[number],
  place: Place,
): string {
  return studioCookie(measuringCookieName, answer, place);
}

/** How Mixpanel names the cookie that it knows a browser by. */
const trace = /^mp_.+_mixpanel$/;

/** The cookies that take away what Mixpanel left in a browser. */
export function endedTraces(header: string, place: Place): string[] {
  return cookieNames(header)
    .filter((name) => trace.test(name))
    .flatMap((name) => endedCookie(name, place));
}
