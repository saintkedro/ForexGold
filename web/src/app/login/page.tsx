import { enterDemo } from "@/lib/actions";

export default function LoginPage() {
  return (
    <main>
      <h1>Demo sign-in</h1>
      <p className="lede">
        This screen opens a local demo session on this computer. It is not a hosted account yet, and it cannot
        enable live trading.
      </p>
      <form action={enterDemo}>
        <button type="submit">Continue on demo</button>
      </form>
      <footer>No broker password is requested.</footer>
    </main>
  );
}
