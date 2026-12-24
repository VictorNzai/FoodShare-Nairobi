# FoodShare-Nairobi

FoodShare-Nairobi links food donors with verified charitable organisations.

## The new app (`web/`)

A Next.js and TypeScript app on Neon Postgres. It replaced the old Express
API (Render) and static HTML pages (Netlify), which were removed from the repo
in December 2026 and remain in git history. See [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) for how it is built and `MIGRATION_PLAN.md` for what is left.

```bash
cd web
npm install
neon env pull          # writes .env.local (never commit it)
npm run db:migrate     # create the tables
npm run db:seed        # sample data on a dev branch; prints the logins
npm run dev            # http://localhost:3000
```

Other commands: `npm run typecheck`, `npm test`, `npm run build`,
`npm run create-admin -- "Full Name" email@example.org`, and
`node scripts/smoke.mjs <password> <access key>` against a running build
(it changes data: `npm run db:seed -- --reset` on the dev branch first).

Email needs `EMAIL_USER` and `EMAIL_PASSWORD` (a Gmail app password); without
them emails are printed to the console in development. Production also needs
`APP_URL`, used in password reset links.

## Hosting

The app runs on Vercel at https://foodshare-nairobi.vercel.app, which serves both
the pages and the server code. Render and Netlify are no longer needed.
