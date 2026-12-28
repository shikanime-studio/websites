import type { Measuring, measuringAnswers } from "./measuring";
import { useSyncExternalStore } from "react";
import { followChoice } from "../choice";
import { endedTraces, measuringCookie, measuringInCookie } from "./measuring";

let shown: Measuring = "unasked";

/** The answer that this page goes by. */
export const currentMeasuring = (): Measuring => shown;

const choice = followChoice<Measuring>({
  current: currentMeasuring,
  show: (answer) => {
    shown = answer;
  },
  chosen: () => measuringInCookie(document.cookie),
});

/** Hears of another answer, also one that was given in another app. */
export const followMeasuring = choice.subscribe;

/** Answers for this browser, here and in every other app of the studio. */
export function chooseMeasuring(
  answer: (typeof measuringAnswers)[number],
): void {
  document.cookie = measuringCookie(answer, window.location);
  choice.set(answer);
}

export function useMeasuring(): Measuring {
  return useSyncExternalStore(
    choice.subscribe,
    currentMeasuring,
    choice.written,
  );
}

function forgetTraces() {
  for (const cookie of endedTraces(document.cookie, window.location))
    document.cookie = cookie;
}

/**
 * Records visits with Mixpanel for as long as the answer is yes. Its script is
 * not even loaded before that, and what it left behind is erased after.
 */
export function measureVisits({
  token,
  host = "https://api-eu.mixpanel.com",
}: {
  token: string;
  host?: string | undefined;
}): () => void {
  const load = async () => {
    const { default: mixpanel } = await import("mixpanel-browser");
    mixpanel.init(token, {
      autocapture: true,
      record_sessions_percent: 100,
      // It can name files and people.
      record_console: false,
      api_host: host,
    });
    return mixpanel;
  };
  let loading: ReturnType<typeof load> | undefined;

  const apply = async () => {
    if (shown !== "yes") {
      const mixpanel = await loading;
      // They may have agreed again meanwhile.
      if (currentMeasuring() === "yes") return;
      mixpanel?.opt_out_tracking();
      forgetTraces();
      return;
    }
    loading ??= load();
    const mixpanel = await loading;
    if (currentMeasuring() !== "yes" || !mixpanel.has_opted_out_tracking())
      return;
    mixpanel.opt_in_tracking();
    mixpanel.start_session_recording();
  };
  const follow = () => {
    // Blocked, or no connection: the app goes on without it.
    apply().catch(() => {
      loading = undefined;
    });
  };
  const stop = followMeasuring(follow);
  follow();
  return stop;
}
