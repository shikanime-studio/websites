/** A stand-in for the event of a browser that can install the app. */
export function offerInstall(outcome: "accepted" | "dismissed") {
  const asked = { times: 0 };
  const event = Object.assign(
    new Event("beforeinstallprompt", { cancelable: true }),
    {
      prompt: () => {
        asked.times += 1;
        return Promise.resolve({ outcome });
      },
    },
  );
  window.dispatchEvent(event);
  return { asked, event };
}
