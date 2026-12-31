import type { Drive } from "./drives";
import { languages } from "@shikanime-studio/design/i18n";
import { Full, Unavailable } from "@shikanime-studio/vfs";
import { describe, expect, it } from "vitest";
import { useWords } from "../../i18n/messages";
import { hookIn } from "../../i18n/testing";
import { stoppedBy, waitingNotice } from "./drive-message";
import { ownDrives } from "./drives";

const [en] = languages.map(({ code }) => hookIn(code, useWords));
const [by] = ownDrives as [Drive];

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
  it("tells of the drive, and never of a lack of network", () => {
    const away = new Unavailable({ message: "" });
    expect(stoppedBy({ count: 1, stopped: away, by })).toBeNull();
    expect(stoppedBy({ count: 1, stopped: null, by })).toBeNull();
    const problem = new Full();
    const found = stoppedBy({ count: 1, stopped: problem, by });
    expect(found).toEqual({ problem, drive: by });
  });
});
