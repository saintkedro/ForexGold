import { readState } from "@/lib/store";

export const dynamic = "force-dynamic";

export default function DiagnosticsPage() {
  const state = readState();
  return (
    <>
      <h1>Activity</h1>
      <p className="lede">
        When a terminal is connected, this page shows why a trade was taken or skipped. The lines below include
        samples so you can see the wording.
      </p>
      <ul>
        {state.notes.map((note, index) => (
          <li key={`${note.ts}-${index}`}>
            <strong>{note.ts}</strong> {note.text}
          </li>
        ))}
      </ul>
    </>
  );
}
