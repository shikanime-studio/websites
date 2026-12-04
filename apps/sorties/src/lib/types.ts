import type { SortieRole, SortieStatus } from "../schema";

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  image: string | null;
  /** True when the Google account carries a calendar grant. */
  calendarConnected: boolean;
}

export interface ParticipantView {
  id: number;
  name: string;
  email: string;
  image: string | null;
  role: SortieRole;
  /** Only the signed-in person's own row may be edited. */
  isSelf: boolean;
  /** Has joined through the link (a user row is attached). */
  joined: boolean;
  syncedAt: number | null;
  syncError: string | null;
  /**
   * Where this person's busy data comes from.
   * - `google`: read from their calendar.
   * - `sample`: a placeholder for someone who has not joined yet, so the
   *   planner can be walked end to end before anyone signs in.
   * - `unknown`: joined, but no calendar grant or no successful read. This is
   *   not "free" and must never be painted as such.
   */
  availability: "google" | "sample" | "unknown";
}

export interface BusyView {
  participantId: number;
  intervals: Array<{ startsAt: number; endsAt: number }>;
}

export interface SortieView {
  id: number;
  title: string;
  note: string;
  status: SortieStatus;
  placeName: string;
  placeQuery: string;
  placeLat: number | null;
  placeLng: number | null;
  timezone: string;
  horizonStart: string;
  horizonDays: number;
  durationMinutes: number;
  shareToken: string;
  proposedStart: number | null;
  eventId: string | null;
  eventLink: string | null;
  organizerName: string;
  isOrganizer: boolean;
  participants: ParticipantView[];
  busy: BusyView[];
  /** Slots that just became blocked for someone who used to be free. */
  conflicts: Array<{
    participantId: number;
    name: string;
    startsAt: number;
    endsAt: number;
  }>;
  createdAt: number;
}

export interface SortieSummary {
  id: number;
  title: string;
  placeName: string;
  shareToken: string;
  status: SortieStatus;
  participantCount: number;
  joinedCount: number;
  proposedStart: number | null;
  timezone: string;
  /** How many of the participants have a calendar read on file. */
  syncedCount: number;
  createdAt: number;
}
