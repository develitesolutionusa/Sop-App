-- Let the migration/owner connection switch to app_user (used by the database
-- tests and by any admin tooling that needs to simulate app access).
grant app_user to current_user;
