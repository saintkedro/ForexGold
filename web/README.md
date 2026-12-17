# Web

Demo dashboard for a beginner Forex and Gold preset. It does not send orders, does not collect a broker password, and does not enable live trading.

```text
cd web
npm install
npm test
npm run dev
```

Open the site and choose **Open workspace**. The practice account starts at $10,000. Overview, Practice, Risk, Accounts, and Activity are local pages. Nothing on those pages sends a broker order. Supabase Auth is described by the migration and is not connected in this shell.

There is no Expert Advisor download. `fg-trend-0.1.0` was not approved for a tester port.
