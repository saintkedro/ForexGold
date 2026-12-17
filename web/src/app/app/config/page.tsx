import { saveConfig } from "@/lib/actions";
import { PRESET_COPY } from "@/lib/presets";
import { readState } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function ConfigPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; saved?: string }>;
}) {
  const query = await searchParams;
  const state = readState();
  const risk = state.risk;
  return (
    <>
      <header className="page-head">
        <div>
          <div className="kicker">Controls</div>
          <h1>Risk</h1>
          <p className="lede">{PRESET_COPY[state.strategy].body}</p>
        </div>
      </header>
      {query.error ? <p className="error">{query.error}</p> : null}
      {query.saved ? <p className="notice">Saved. Live trading is still off.</p> : null}
      <form action={saveConfig} className="panel">
        <header>
          <h2>Preset</h2>
          <span className="badge badge-off">Live off</span>
        </header>
        <div className="form-card">
          <label htmlFor="strategy">Market</label>
          <select id="strategy" name="strategy" defaultValue={state.strategy}>
            <option value="forex">Forex</option>
            <option value="gold">Gold</option>
          </select>
          <Field id="riskPerTradePct" label="Risk per trade (%)" min={0.1} max={1} step={0.1} value={risk.riskPerTradePct} />
          <Field id="dailyLossLimitPct" label="Daily loss stop (%)" min={0.5} max={5} step={0.1} value={risk.dailyLossLimitPct} />
          <Field id="maxDrawdownPct" label="Drawdown stop (%)" min={5} max={20} step={1} value={risk.maxDrawdownPct} />
          <Field id="maxOpenPositions" label="Open trades at once" min={1} max={5} step={1} value={risk.maxOpenPositions} />
          <Field id="maxTradesPerDay" label="New trades per day" min={1} max={10} step={1} value={risk.maxTradesPerDay} />
          <Field id="rewardMultiple" label="Target, as a multiple of the stop" min={1} max={5} step={0.5} value={risk.rewardMultiple} />
          <Field id="consecutiveLossesBeforePause" label="Losing trades before a pause" min={2} max={3} step={1} value={risk.consecutiveLossesBeforePause} />
          <div className="locked">
            <span className="badge">Stop required</span>
            <span className="badge badge-neutral">No martingale</span>
            <span className="badge badge-neutral">No grid</span>
            <span className="badge badge-off">Live trading off</span>
          </div>
          <button type="submit">Save preset</button>
        </div>
      </form>
    </>
  );
}

function Field({
  id,
  label,
  min,
  max,
  step,
  value,
}: {
  id: string;
  label: string;
  min: number;
  max: number;
  step: number;
  value: number;
}) {
  return (
    <>
      <label htmlFor={id}>
        {label} ({min} to {max})
      </label>
      <input id={id} name={id} type="number" min={min} max={max} step={step} defaultValue={value} required />
    </>
  );
}
