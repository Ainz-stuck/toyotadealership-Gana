# Toyota Dealership

A Next.js and TypeScript Toyota dealership app styled with global CSS.

## Run locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) for the dealership admin dashboard.

## Features

- Dealership management screens for inventory, customers, transactions, staff, reports, activity, and test drives
- Management search, filters, record editing, and CSV export
- Dashboard records and management changes stored in the browser in demo mode
- Supabase staff authentication and live data when both Supabase environment variables are configured

In development, the app uses demo mode when Supabase is not configured. A production deployment without Supabase configuration blocks sign-in instead of opening demo access. Demo data uses browser storage; do not enter real passwords or sensitive customer information in demo mode.

## Validation

```bash
npm run lint
npm test
npm run build
```
