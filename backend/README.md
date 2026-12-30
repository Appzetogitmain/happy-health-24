# Backend layout

The API stays in `backend/`. It is a modular monolith: each business area owns its routes, rules, and persistence. Only the implemented areas have folders today.

```text
src/
  app.ts                    HTTP setup and route registration
  entry/http.ts             HTTP startup and shutdown
  config/                   Environment and database connection
  middleware/               Validation and error handling
  modules/system/           Health and readiness routes
  modules/platform/         Public platform config and its model
```

Add new areas under `src/modules/` as their first server flow is built. Release 1 needs identity, patients, providers, verification, catalog, bookings, appointments, orders, quotes, trips, dispatch, jobs, handshakes, payments, ledger, records, notifications, and support. A booking owns the shared ID and status history; the service module owns its workflow. Later categories add modules only when they need distinct server behavior.

Keep HTTP handlers thin. Put validation at request boundaries and enforce authorization and state transitions in server-side business code. Add a socket transport only with its first authenticated event. Add a model, test, integration adapter, or background worker only when that module needs it. Keep files for one module together instead of growing global `routes/` and `models/` directories.

Current endpoints remain `/api/v1/health`, `/api/v1/health/ready`, and `/api/v1/platform/config`. Run `npm run dev` locally or `npm run build && npm start` for compiled output. Production startup requires explicit `MONGODB_URI` and `CORS_ORIGIN`; replace the local example values. Run `npm test` for the configuration regression checks.
