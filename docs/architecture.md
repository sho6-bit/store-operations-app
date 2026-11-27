# Architecture and Data Review

## Application boundaries

The project is a React single-page application built by Vite and packaged for Android by Capacitor. There is no repository-owned backend, HTTP API, server-side controller, or database migration layer.

`App.jsx` manages the Supabase authentication session. Authenticated users enter `AppLayout.jsx`, which currently owns navigation, application state, business actions, local persistence, and cloud synchronization. Feature pages receive state and callbacks from this controller.

## Persistence model

The browser maintains two local-storage records: application data and application settings. The application also synchronizes an object shaped as `{ store, settings }` to the `app_data` JSON field of the authenticated user's `store_app_data` row in Supabase.

The `store` object contains `products`, `customers`, `suppliers`, `sales`, `purchases`, `cashTransactions`, and `loans`. Records are linked in application code through generated IDs. Transaction items reference product IDs; transactions reference a customer or supplier ID; related cash movements use source transaction or settlement IDs.

## Database limitations and recommendations

No SQL schema, migrations, constraints, or ERD were present in the repository, so table keys, column types, and policies could not be verified from source control. The current single JSON document design is simple for a small dataset but provides no database-enforced referential integrity, query indexes for reporting, conflict resolution, or audit trail.

Before scaling beyond a small trusted-user workflow, introduce reviewed migrations and document: the `store_app_data` table, a primary or unique key on `user_id`, RLS policies using `auth.uid()`, update timestamps, backup/retention requirements, and recovery procedures. A future normalized design could separate products, parties, transactions, transaction items, and cash movements, but that is a product and migration project rather than a safe refactor of this client.
