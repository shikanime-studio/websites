import type { SyncState } from "./drive-atoms";
import type { Drive } from "./drives";
import { languages } from "@shikanime-studio/design/i18n";
import { Full, Unavailable } from "@shikanime-studio/vfs";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { useWords } from "../../i18n/messages";
import { hookIn } from "../../i18n/testing";
import {
  stoppedBy,
  syncNotices,
  syncStatus,
  waitingNotice,
} from "./drive-message";
import { ownDrives } from "./drives";

const [en, fr, ja] = languages.map(({ code }) => hookIn(code, useWords));
const [drive, by] = ownDrives as [Drive, Drive];
const settled = {
  photos: { sending: null, problems: [], strangers: [], stopped: null },
  edits: { isSynced: true, problems: [], stopped: null },
} as unknown as SyncState;

describe("syncStatus", () => {
  it("counts what is being sent, in every language", async () => {
    await fc.assert(
      fc.property(fc.integer({ min: 1, max: 900 }), (total) => {
        const sending = { ...settled.photos, sending: { total, done: 0 } };
        for (const t of [en!, fr!, ja!]) {
          const status = syncStatus({ ...settled, photos: sending }, t);
          expect(status).toContain(String(total));
        }
      }),
    );
    expect(syncStatus(settled, fr!)).toBe("Tout est synchronisé");
  });
});

describe("syncNotices", () => {
  it("says a problem once, with the photo it is of", () => {
    const problem = { name: "a.jpg", error: { _tag: "Full" } };
    const state = {
      ...settled,
      photos: { ...settled.photos, problems: [problem, problem] },
    } as unknown as SyncState;
    expect(syncNotices(state, drive, fr!)).toEqual([
      "a.jpg\u00A0: Il n'y a plus de place dans le drive.",
    ]);
    expect(syncNotices(settled, drive, ja!)).toEqual([]);
  });
});

describe("waitingNotice", () => {
  it("counts what waits, and says what a network would not solve", () => {
    const away = new Unavailable({ message: "" });
    expect(waitingNotice({ count: 0, stopped: away, by }, en!)).toBeNull();
    const waits = "2 exports wait in this browser for the drive.";
    expect(waitingNotice({ count: 2, stopped: away, by }, en!)).toBe(waits);
    expect(waitingNotice({ count: 2, stopped: new Full(), by }, en!)).toBe(
      `${waits} There is no room left in the drive.`,
    );
  });
});

describe("stoppedBy", () => {
  it("tells of the drive, and never of a lack of network", async () => {
    const problem = fc.constantFrom(
      null,
      new Unavailable({ message: "" }),
      new Full(),
    );
    await fc.assert(
      fc.property(problem, problem, problem, (photos, edits, waiting) => {
        const state = {
          photos: { ...settled.photos, stopped: photos },
          edits: { ...settled.edits, stopped: edits },
        } as unknown as SyncState;
        const found = stoppedBy(state, drive, {
          ...{ count: 1, stopped: waiting, by },
        });
        const isFull = [photos, edits, waiting].some(
          (one) => one?._tag === "Full",
        );
        expect(found?.problem._tag ?? null).toBe(isFull ? "Full" : null);
        // What waits for another drive says which one that is.
        const isOfSync = [photos, edits].some((one) => one?._tag === "Full");
        if (found) expect(found.drive).toBe(isOfSync ? drive : by);
      }),
    );
  });
});
