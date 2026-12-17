import { entryDecision } from "@/lib/license";

const EXP = 1893456000;

export default function AppHome() {
  const now = Math.floor(Date.now() / 1000);
  const decision = entryDecision({
    exp: EXP,
    modes: "demo",
    now,
    lastVerifiedAt: now,
  });
  return (
    <>
      <h1>Your demo</h1>
      <section className="card">
        <p>Plan: research demo. Mode: demo. Live trading: off.</p>
        <p>License grace if the connection drops: 72 hours. After that, new entries stop and existing stops stay.</p>
        <p>{decision.reason}</p>
        <p className="locked">Stops on open trades: kept.</p>
      </section>
      <p className="note">
        The current strategy version was not approved for an Expert Advisor. You can still learn the preset and
        the account form. Nothing here places a trade.
      </p>
    </>
  );
}
