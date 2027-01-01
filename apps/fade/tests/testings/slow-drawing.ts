import type { Page } from "@playwright/test";

/** From when it is called, a drawing starts late, as on a slow device. */
export async function slowDown(page: Page) {
  await page.addInitScript(() => {
    const state = { late: 0 };
    Object.assign(window, { slowDown: (late: number) => (state.late = late) });
    const post = Worker.prototype.postMessage;
    Worker.prototype.postMessage = function (
      this: Worker,
      ...args: Parameters<typeof post>
    ) {
      const isDrawing = JSON.stringify(args[0]).includes('"tag":"render"');
      const send = () => post.apply(this, args);
      if (isDrawing && state.late > 0) setTimeout(send, state.late);
      else send();
    } as typeof post;
  });
  return (late: number) =>
    page.evaluate(
      (late) =>
        (window as unknown as { slowDown: (late: number) => void }).slowDown(
          late,
        ),
      late,
    );
}
