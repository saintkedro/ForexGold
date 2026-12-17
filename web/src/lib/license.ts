/** Offline license check. Stops stay on even when new entries are blocked. */

export const GRACE_HOURS = 72;

export type LicenseMode = "demo" | "live" | "demo_and_live";

export type EntryDecision = {
  entriesAllowed: boolean;
  restoreStops: true;
  reason: string;
};

export function entryDecision(input: {
  exp: number;
  modes: LicenseMode;
  now: number;
  lastVerifiedAt: number | null;
  graceHours?: number;
}): EntryDecision {
  const graceHours = input.graceHours ?? GRACE_HOURS;
  const restoreStops = true as const;
  if (input.modes !== "demo") {
    return { entriesAllowed: false, restoreStops, reason: "Live entries are off in this build." };
  }
  if (input.lastVerifiedAt === null || input.lastVerifiedAt > input.exp) {
    return { entriesAllowed: false, restoreStops, reason: "This license has not been verified." };
  }
  const graceEnd = input.lastVerifiedAt + graceHours * 3600;
  if (input.now > graceEnd) {
    return {
      entriesAllowed: false,
      restoreStops,
      reason: "The 72-hour offline window has ended. Open trades keep their stops.",
    };
  }
  return { entriesAllowed: true, restoreStops, reason: "Demo entries are allowed. Live trading is off." };
}
