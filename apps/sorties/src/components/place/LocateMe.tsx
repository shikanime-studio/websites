import type { Point } from "@shikanime-studio/foundation/places/place";
import { Button } from "@astryxdesign/core/Button";
import { useToast } from "@astryxdesign/core/Toast";
import { Task } from "@shikanime-studio/foundation/task";
import { useTask } from "@shikanime-studio/foundation/use-task";
import { Duration, Effect } from "effect";
import { useWords } from "../../i18n/messages";
import { PAGE_POLICY } from "../../lib/config";
import { Needing } from "../needs/Needing";

/** Where this device is, or that the browser won't tell. */
const here = Effect.callback<Point, "denied">((resume) => {
  navigator.geolocation.getCurrentPosition(
    ({ coords }) =>
      resume(Effect.succeed({ lat: coords.latitude, lng: coords.longitude })),
    () => resume(Effect.fail("denied")),
    {
      enableHighAccuracy: true,
      timeout: Duration.toMillis(PAGE_POLICY.locatePatience),
    },
  );
});

/** Most sorties begin near who plans them. */
export function LocateMe({ onFound }: { onFound: (point: Point) => void }) {
  const t = useWords();
  const toast = useToast();
  const { run, task } = useTask({
    onFailed: (why) => toast({ body: why, type: "error" }),
  });
  const isLocating = Task.$is("Running")(task);
  const found = Effect.tap(here, (point) => Effect.sync(() => onFound(point)));

  return (
    <Needing of="location">
      {(off) => (
        <Button
          {...off}
          isLoading={isLocating}
          label={t(isLocating ? "place.locating" : "place.locate")}
          onClick={() => void run(found, () => t("place.denied"))}
          size="sm"
          variant="secondary"
        />
      )}
    </Needing>
  );
}
