import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import { SharedCommission } from "./contract";

describe("sharedCommission", () => {
  it("lets no address through to who only has the link", () => {
    const person = { id: 1, userId: "ren", name: "Ren", email: "ren@example.com" };
    const row = {
      id: 1,
      title: "Portraits",
      description: "",
      status: "scheduled",
      characterName: "",
      shootingDate: null,
      timezone: "Europe/Paris",
      locationName: "",
      locationQuery: "",
      locationLat: null,
      locationLng: null,
      shareToken: "0123456789abcdef01234567",
      invitees: [person],
      attendees: [person],
      characters: [],
      cast: [],
      photographerName: "Mika",
      clientName: "Aiko",
      photos: [],
    } as const;
    const sent = JSON.stringify(Schema.encodeSync(SharedCommission)(row));
    expect(sent).toContain("Ren");
    expect(sent).not.toContain("@");
  });
});
