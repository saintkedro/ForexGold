"""Validate ForexGold JSON examples against the Milestone 1 schemas.

Valid examples live in shared/schemas/examples/*.json.
Invalid examples live in shared/schemas/examples/invalid/*.json and must fail.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

from jsonschema import Draft202012Validator
from jsonschema.exceptions import ValidationError

ROOT = Path(__file__).resolve().parents[1]
SCHEMA_DIR = ROOT / "shared" / "schemas"
EXAMPLES = SCHEMA_DIR / "examples"
INVALID = EXAMPLES / "invalid"

SCHEMA_FOR_EXAMPLE = {
    "strategy-forex.json": "strategy-profile.schema.json",
    "strategy-gold.json": "strategy-profile.schema.json",
    "strategy-forex-0.2.0.json": "strategy-profile-0.2.0.schema.json",
    "strategy-gold-0.2.0.json": "strategy-profile-0.2.0.schema.json",
    "strategy-forex-0.3.0.json": "strategy-profile-0.3.0.schema.json",
    "strategy-gold-0.3.0.json": "strategy-profile-0.3.0.schema.json",
    "strategy-forex-0.4.0.json": "strategy-profile-0.4.0.schema.json",
    "strategy-gold-0.4.0.json": "strategy-profile-0.4.0.schema.json",
    "strategy-forex-0.5.0.json": "strategy-profile-0.5.0.schema.json",
    "strategy-gold-0.5.0.json": "strategy-profile-0.5.0.schema.json",
    "strategy-gold-symbol.json": "strategy-profile.schema.json",
    "risk-default.json": "risk-profile.schema.json",
    "risk-above-ceiling.json": "risk-profile.schema.json",
    "risk-live-enabled.json": "risk-profile.schema.json",
    "license-payload.json": "license-payload.schema.json",
    "diagnostic-event.json": "diagnostic-event.schema.json",
}


def load_json(path: Path) -> object:
    return json.loads(path.read_text(encoding="utf-8"))


def validator_for(schema_name: str) -> Draft202012Validator:
    schema = load_json(SCHEMA_DIR / schema_name)
    Draft202012Validator.check_schema(schema)
    return Draft202012Validator(schema)


def band_order_errors(instance: object) -> list[str]:
    if not isinstance(instance, dict):
        return []
    parameters = instance.get("parameters")
    if not isinstance(parameters, dict):
        return []
    errors: list[str] = []
    pairs = (("rsiLongMin", "rsiLongMax"), ("rsiShortMin", "rsiShortMax"))
    for low_key, high_key in pairs:
        low = parameters.get(low_key)
        high = parameters.get(high_key)
        if isinstance(low, (int, float)) and isinstance(high, (int, float)) and low > high:
            errors.append(f"{low_key} {low} is above {high_key} {high}")
    return errors


def main() -> int:
    failures: list[str] = []
    checked = 0

    for path in sorted(EXAMPLES.glob("*.json")):
        checked += 1
        schema_name = SCHEMA_FOR_EXAMPLE.get(path.name)
        if schema_name is None:
            failures.append(f"{path.name}: no schema mapping")
            continue
        instance = load_json(path)
        errors = list(validator_for(schema_name).iter_errors(instance))
        errors.extend(band_order_errors(instance))
        if errors:
            detail = "; ".join(
                error.message if isinstance(error, ValidationError) else str(error)
                for error in errors
            )
            failures.append(f"{path.name} should be valid: {detail}")

    invalid_paths = sorted(INVALID.glob("*.json"))
    if not invalid_paths:
        failures.append("invalid examples directory is empty")

    for path in invalid_paths:
        checked += 1
        schema_name = SCHEMA_FOR_EXAMPLE.get(path.name)
        if schema_name is None:
            failures.append(f"invalid/{path.name}: no schema mapping")
            continue
        instance = load_json(path)
        schema_errors = list(validator_for(schema_name).iter_errors(instance))
        if not schema_errors:
            failures.append(f"invalid/{path.name} should have been rejected")

    if failures:
        print("Schema validation failed:")
        for failure in failures:
            print(f"  - {failure}")
        return 1

    print(f"Validated {checked} examples against Milestone 1 schemas.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
