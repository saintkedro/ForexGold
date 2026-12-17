import { readState } from "@/lib/store";

export const dynamic = "force-dynamic";

export default function DiagnosticsPage() {
  const state = readState();
  return (
    <>
      <header className="page-head">
        <div>
          <div className="kicker">Log</div>
          <h1>Activity</h1>
          <p className="lede">Preset saves, account links, and practice results for this workspace.</p>
        </div>
      </header>
      <section className="panel">
        <table>
          <thead>
            <tr>
              <th>When</th>
              <th>Event</th>
            </tr>
          </thead>
          <tbody>
            {state.notes.map((note, index) => (
              <tr key={`${note.ts}-${index}`}>
                <td>{note.ts === "Sample" ? "Sample" : note.ts.slice(0, 16).replace("T", " ")}</td>
                <td>{note.text}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}
