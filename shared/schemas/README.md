# Schemas

Versioned contracts for strategy profiles, risk profiles, license payloads, and diagnostic events.

```text
python -m pip install jsonschema
python scripts/validate_schemas.py
```

`examples/` must validate. `examples/invalid/` must be rejected. Percent fields in the risk profile are percentages: `0.5` means 0.5 percent. `liveTradingEnabled` is fixed to `false` until a later milestone changes this schema.
