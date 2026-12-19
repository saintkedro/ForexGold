import { formatInTimeZone } from "date-fns-tz";

import { DisclaimerBanner } from "@/components/ui/disclaimer-banner";
import { PageHeader } from "@/components/ui/page-header";
import { FX_SESSIONS, isSessionOpen, minutesToSessionClose, sessionOverlaps } from "@/lib/sessions";

export const dynamic = "force-dynamic";

export default function SessionsPage() {
  const now = new Date();
  const overlaps = sessionOverlaps(now);
  return (
    <>
      <PageHeader
        kicker="Market Intelligence"
        title="Session monitor"
        description="FX session hours with IANA zones and DST-aware local times."
      />
      <DisclaimerBanner variant="indicative">
        Session windows are approximate market-hours guides, not exchange calendars.
      </DisclaimerBanner>
      {overlaps.length > 0 ? (
        <p className="notice">Overlap now: {overlaps.join(" + ")}</p>
      ) : null}
      <section className="stats">
        {FX_SESSIONS.map((session) => {
          const open = isSessionOpen(session, now);
          const mins = minutesToSessionClose(session, now);
          return (
            <article key={session.id} className="stat">
              <span>{session.label}</span>
              <strong>{open ? "Open" : "Closed"}</strong>
              <p className="muted">
                Local {formatInTimeZone(now, session.zone, "HH:mm zzz")} · {open ? `${mins}m to close` : "—"}
              </p>
            </article>
          );
        })}
      </section>
      <p className="fine">UTC now: {now.toISOString()}</p>
    </>
  );
}