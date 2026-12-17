# Research

Python harness for `fg-trend-0.1.0` and `fg-risk-0.1.0`.

This package evaluates indicators, signal direction, and risk decisions on synthetic bars. It does not send brokerage orders. A passing test is a logic check. It is not evidence that the strategy makes money.

```text
cd research
python -m pip install pytest
python -m pytest
python -m forexgold.parity
```

The parity fixture is `fixtures/parity/fg-trend-0.1.0.json`. Later MQL5 work should reproduce those indicator values and signal directions.

The 2024 historical study, when a cache is present or the network can reach the declared source:

```text
python -m forexgold.backtest
```

That writes `reports/m3-2024-dukascopy.md`. The report is a research record. It is not a performance claim. Raw vendor files stay in `research/data/` and are not committed.
