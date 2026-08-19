-- Runs once, at container init (docker-entrypoint-initdb.d), as the POSTGRES_USER bootstrap role,
-- which Postgres grants superuser by default. The app must NEVER connect as that role in any
-- environment, dev included: a superuser bypasses row-level security unconditionally, regardless
-- of any policy defined in the Drizzle schema. See ADR 0001.
CREATE ROLE app_user WITH LOGIN NOSUPERUSER NOBYPASSRLS PASSWORD 'app_password';

GRANT CONNECT ON DATABASE console TO app_user;
GRANT USAGE ON SCHEMA public TO app_user;

-- Applies to tables that exist yet (none, at init time) and future ones created by the
-- superuser role via `drizzle-kit migrate` - so a new migration doesn't silently leave a table
-- ungranted and invisible to the app, or worse, require remembering a manual GRANT per migration.
ALTER DEFAULT PRIVILEGES FOR ROLE console IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO app_user;
