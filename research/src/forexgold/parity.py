"""Replay the frozen parity fixture.

The printed lines describe logic checks. They are not market performance.
"""

from __future__ import annotations

import json
from pathlib import Path

DISCLAIMER = (
    "These results test decision logic only. They are not market performance."
)


def fixture_path() -> Path:
    return Path(__file__).resolve().parents[2] / "fixtures" / "parity" / "fg-trend-0.1.0.json"


def load_fixture(path: Path | None = None) -> dict:
    return json.loads((path or fixture_path()).read_text(encoding="utf-8"))


def main() -> None:
    payload = load_fixture()
    print(DISCLAIMER)
    print(payload["disclaimer"])
    print(
        f"Fixture {payload['strategyVersion']} / {payload['riskVersion']}: "
        f"{len(payload['signals'])} signal cases, {len(payload['indicators'])} indicator cases."
    )
