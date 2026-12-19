import { formatInTimeZone } from "date-fns-tz";

export type FxSessionId = "sydney" | "tokyo" | "london" | "newYork";

export type FxSession = {
  id: FxSessionId;
  label: string;
  zone: string;
  openHour: number;
  openMinute: number;
  closeHour: number;
  closeMinute: number;
};

export const FX_SESSIONS: FxSession[] = [
  { id: "sydney", label: "Sydney", zone: "Australia/Sydney", openHour: 7, openMinute: 0, closeHour: 16, closeMinute: 0 },
  { id: "tokyo", label: "Tokyo", zone: "Asia/Tokyo", openHour: 9, openMinute: 0, closeHour: 18, closeMinute: 0 },
  { id: "london", label: "London", zone: "Europe/London", openHour: 8, openMinute: 0, closeHour: 17, closeMinute: 0 },
  { id: "newYork", label: "New York", zone: "America/New_York", openHour: 8, openMinute: 0, closeHour: 17, closeMinute: 0 },
];

function minutesInZone(date: Date, zone: string): number {
  const parts = formatInTimeZone(date, zone, "H m").split(" ").map(Number);
  return parts[0] * 60 + parts[1];
}

function sessionMinutes(session: FxSession): { open: number; close: number } {
  return {
    open: session.openHour * 60 + session.openMinute,
    close: session.closeHour * 60 + session.closeMinute,
  };
}

export function isSessionOpen(session: FxSession, at: Date = new Date()): boolean {
  const now = minutesInZone(at, session.zone);
  const { open, close } = sessionMinutes(session);
  return now >= open && now < close;
}

export function minutesToSessionClose(session: FxSession, at: Date = new Date()): number {
  const now = minutesInZone(at, session.zone);
  const { close } = sessionMinutes(session);
  return Math.max(0, close - now);
}

export function sessionOverlaps(at: Date = new Date()): string[] {
  const open = FX_SESSIONS.filter((s) => isSessionOpen(s, at)).map((s) => s.label);
  if (open.length < 2) return [];
  return open;
}