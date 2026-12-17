import Link from "next/link";

import { Logo } from "@/components/logo";
import { enterDemo } from "@/lib/actions";

export default function LoginPage() {
  return (
    <div className="auth">
      <section className="auth-story">
        <Logo light />
        <div>
          <div className="kicker">Workspace</div>
          <h1>Start with a practice balance.</h1>
          <p>Ten thousand dollars on paper. Stops and targets you can see. No path from this screen to a live order.</p>
        </div>
        <p>Session stays on this computer.</p>
      </section>
      <section className="auth-panel">
        <div className="auth-card">
          <Link href="/"><Logo /></Link>
          <h2>Open your practice workspace</h2>
          <p className="lede">This continues a local demo session. It cannot place a broker order.</p>
          <form action={enterDemo}>
            <button type="submit">Continue</button>
          </form>
        </div>
      </section>
    </div>
  );
}
