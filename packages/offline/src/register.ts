/**
 * Starts the worker of `build.ts`. There is none in development, where a kept
 * file would hide a change.
 */
export function registerWorker(): void {
  if (!import.meta.env.PROD || !("serviceWorker" in navigator)) return;
  // Refused in a private window of some browsers: the app works without it.
  navigator.serviceWorker.register("/sw.js").catch(() => undefined);
}
