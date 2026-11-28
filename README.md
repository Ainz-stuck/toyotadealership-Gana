# Toyota Dealership

A Next.js and TypeScript Toyota dealership app styled with global CSS.

## Run locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) for dealership management or [http://localhost:3000/customer](http://localhost:3000/customer) for the customer portal.

## Features

- Dealership management screens for inventory, customers, transactions, staff, reports, activity, and test drives
- Customer portal screens for account access, vehicles, saved vehicles, test drives, inquiries, notifications, support, and profile management
- Management search, filters, record editing, and CSV export
- Customer portal navigation, account recovery, profile settings, and inquiry/test-drive flows
- Customer records and management changes stored in the browser for the demo

The current app is a frontend prototype. Customer demo credentials exist only in the current page session; saved customer records and management data use browser storage. Nothing is connected to a dealership API or authentication provider, so do not use real passwords or sensitive customer information.

## Validation

```bash
npm run lint
npm run build
```
