# Supabase

`migrations/20261217170000_m6_identity.sql` is the Milestone 6 schema: profiles, demo licenses, MT5 account number and broker name, risk presets, diagnostics, and audit rows.

Row-level security limits each table to the signed-in user. Licenses are readable by that user and are not writable from the browser. There is no brokerage password column. No service-role key belongs in this directory. A hosted project is not connected yet.
