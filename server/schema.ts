// Idempotent schema, applied on every start.
export const SCHEMA = `
-- Idempotent schema: safe to run on every start.
CREATE TABLE IF NOT EXISTS tenants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL
);

CREATE TABLE IF NOT EXISTS users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id),
  email text NOT NULL UNIQUE,
  full_name text NOT NULL,
  role text NOT NULL CHECK (role IN ('viewer', 'editor', 'approver', 'admin')),
  password_hash text NOT NULL,
  failed_logins int NOT NULL DEFAULT 0,
  locked_until timestamptz,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE users ADD COLUMN IF NOT EXISTS password_changed_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE users ADD COLUMN IF NOT EXISTS must_change_password boolean NOT NULL DEFAULT false;
ALTER TABLE users ADD COLUMN IF NOT EXISTS totp_secret text;
ALTER TABLE users ADD COLUMN IF NOT EXISTS totp_enabled boolean NOT NULL DEFAULT false;
ALTER TABLE users ADD COLUMN IF NOT EXISTS totp_last_step bigint NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS sessions (
  token_hash text PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users(id),
  expires_at timestamptz NOT NULL
);

-- One table for all module data: kind 'requirement' (key = checklist index) or 'record'.
CREATE TABLE IF NOT EXISTS records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id),
  module_id text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('requirement', 'record')),
  key text,
  data jsonb NOT NULL,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'approved')),
  version int NOT NULL DEFAULT 1,
  created_by uuid NOT NULL REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid NOT NULL REFERENCES users(id),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE records DROP CONSTRAINT IF EXISTS records_status_check;
ALTER TABLE records ADD CONSTRAINT records_status_check CHECK (status IN ('draft', 'approved', 'retired'));
CREATE UNIQUE INDEX IF NOT EXISTS records_requirement_key ON records (tenant_id, module_id, key) WHERE kind = 'requirement';
CREATE INDEX IF NOT EXISTS records_module ON records (tenant_id, module_id);

CREATE TABLE IF NOT EXISTS signatures (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id),
  module_id text NOT NULL,
  record_id uuid NOT NULL REFERENCES records(id),
  user_id uuid NOT NULL REFERENCES users(id),
  signer_name text NOT NULL,
  meaning text NOT NULL CHECK (meaning IN ('Reviewed', 'Approved', 'Verified')),
  record_hash text NOT NULL,
  signed_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS audit_log (
  id bigserial PRIMARY KEY,
  tenant_id uuid NOT NULL,
  module_id text,
  at timestamptz NOT NULL DEFAULT clock_timestamp(),
  user_id uuid,
  user_name text,
  action text NOT NULL,
  table_name text NOT NULL,
  row_id uuid NOT NULL,
  old_data jsonb,
  new_data jsonb,
  reason text,
  prev_hash text NOT NULL,
  hash text NOT NULL
);
CREATE INDEX IF NOT EXISTS audit_log_module ON audit_log (tenant_id, module_id, id);

-- Hash of one audit entry; used when writing and when verifying the chain.
CREATE OR REPLACE FUNCTION audit_entry_hash(a audit_log) RETURNS text LANGUAGE sql IMMUTABLE AS $$
  SELECT encode(sha256(convert_to(concat_ws('|',
    a.prev_hash, a.tenant_id, a.module_id,
    to_char(a.at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US'),
    a.user_id, a.user_name, a.action, a.table_name, a.row_id,
    a.old_data::text, a.new_data::text, a.reason), 'UTF8')), 'hex')
$$;

CREATE OR REPLACE FUNCTION audit_chain() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  -- Serialise writers per tenant so each entry links to the one before it.
  PERFORM pg_advisory_xact_lock(hashtext(NEW.tenant_id::text));
  NEW.at := clock_timestamp();
  NEW.prev_hash := coalesce((SELECT hash FROM audit_log WHERE tenant_id = NEW.tenant_id ORDER BY id DESC LIMIT 1), 'GENESIS');
  NEW.hash := audit_entry_hash(NEW);
  RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION forbid_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION '% is append-only', TG_TABLE_NAME;
END $$;

-- Writes who/what/when/old/new/reason for every change; user and reason come from the transaction settings.
CREATE OR REPLACE FUNCTION audit_row() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  -- Secrets and counters never go into the audit trail.
  hidden text[] := ARRAY['password_hash', 'totp_secret', 'totp_last_step', 'failed_logins'];
  o jsonb := CASE WHEN TG_OP = 'INSERT' THEN NULL ELSE to_jsonb(OLD) - hidden END;
  n jsonb := CASE WHEN TG_OP = 'DELETE' THEN NULL ELSE to_jsonb(NEW) - hidden END;
  r jsonb := coalesce(n, o);
BEGIN
  IF o = n THEN RETURN NULL; END IF;
  -- Only account events (sign-up from the CLI, lockouts) may happen without a signed-in user.
  IF nullif(current_setting('app.user_id', true), '') IS NULL AND TG_TABLE_NAME <> 'users' THEN
    RAISE EXCEPTION 'audited change without a signed-in user';
  END IF;
  INSERT INTO audit_log (tenant_id, module_id, user_id, user_name, action, table_name, row_id, old_data, new_data, reason, prev_hash, hash)
  VALUES ((r->>'tenant_id')::uuid, r->>'module_id', nullif(current_setting('app.user_id', true), '')::uuid, coalesce(nullif(current_setting('app.user_name', true), ''), 'system'),
          TG_OP, TG_TABLE_NAME, (r->>'id')::uuid, o, n, nullif(current_setting('app.reason', true), ''), '', '');
  RETURN NULL;
END $$;

DROP TRIGGER IF EXISTS audit_log_chain ON audit_log;
CREATE TRIGGER audit_log_chain BEFORE INSERT ON audit_log FOR EACH ROW EXECUTE FUNCTION audit_chain();
DROP TRIGGER IF EXISTS audit_log_append_only ON audit_log;
CREATE TRIGGER audit_log_append_only BEFORE UPDATE OR DELETE OR TRUNCATE ON audit_log FOR EACH STATEMENT EXECUTE FUNCTION forbid_change();
DROP TRIGGER IF EXISTS signatures_append_only ON signatures;
CREATE TRIGGER signatures_append_only BEFORE UPDATE OR DELETE OR TRUNCATE ON signatures FOR EACH STATEMENT EXECUTE FUNCTION forbid_change();
DROP TRIGGER IF EXISTS records_audit ON records;
CREATE TRIGGER records_audit AFTER INSERT OR UPDATE OR DELETE ON records FOR EACH ROW EXECUTE FUNCTION audit_row();
DROP TRIGGER IF EXISTS users_audit ON users;
CREATE TRIGGER users_audit AFTER INSERT OR UPDATE ON users FOR EACH ROW EXECUTE FUNCTION audit_row();
DROP TRIGGER IF EXISTS signatures_audit ON signatures;
CREATE TRIGGER signatures_audit AFTER INSERT ON signatures FOR EACH ROW EXECUTE FUNCTION audit_row();

-- Tenant isolation: the API runs data queries as app_user with app.tenant_id set.
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_user') THEN CREATE ROLE app_user NOLOGIN; END IF;
END $$;
GRANT app_user TO CURRENT_USER;
GRANT SELECT, INSERT, UPDATE ON records TO app_user;
GRANT SELECT, INSERT ON signatures, audit_log TO app_user;
GRANT USAGE ON SEQUENCE audit_log_id_seq TO app_user;
GRANT SELECT, INSERT, UPDATE ON users TO app_user;

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['users', 'records', 'signatures', 'audit_log'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation ON %I', t);
    EXECUTE format($p$CREATE POLICY tenant_isolation ON %I TO app_user
      USING (tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid)
      WITH CHECK (tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid)$p$, t);
  END LOOP;
END $$;
`;
