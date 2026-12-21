# Florist Order Management

Web application for a family flower shop that takes hundreds of orders for Día de los Santos and used to track them on paper.

Built with Next.js, TypeScript, PostgreSQL and Supabase. The user interface is in Spanish.

## Status

| Feature | Status |
| --- | --- |
| Sign in | Done |
| Create, edit and search orders | Done |
| Order status | Done |
| Advance payments | Planned |
| Printable receipt | Planned |
| Preparation list per day | Planned |
| Product and user management | Planned |

The design is described in [docs](docs).

## Set up

You need Node.js 22 or later and a [Supabase](https://supabase.com) project.

1. Install the dependencies:

   ```bash
   npm install
   ```

2. Copy `.env.example` to `.env.local` and fill in the first three values. `TEST_DATABASE_URL` is only for the tests.

3. Create the tables. In Supabase, open the SQL editor and run the files in `supabase/migrations`, in order.

4. Create the first user. In Supabase, open Authentication, add a user with an email and password, and then run this in the SQL editor:

   ```sql
   insert into public.profiles (user_id, display_name, role)
   select id, 'Name to show', 'ADMIN' from auth.users where email = 'user@example.com';
   ```

   An account without a row in `profiles` cannot see any order. Turn off public sign-ups in Supabase as well.

5. Start the application at http://localhost:3000:

   ```bash
   npm run dev
   ```

## Checks

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

The database tests are skipped unless `TEST_DATABASE_URL` is set. They delete everything in that database, so use a separate local one whose name ends in `_test`.

## Customer data

Never commit real customer data or photos of real orders. Use invented names and phones in tests and examples.
