export function Logo({ light = false }: { light?: boolean }) {
  return (
    <span className={light ? "logo logo-light" : "logo"}>
      <span className="logo-mark" aria-hidden="true">
        Fg
      </span>
      ForexGold
    </span>
  );
}
