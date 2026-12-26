CREATE TABLE IF NOT EXISTS vant.firestore_outbox (
  id bigserial PRIMARY KEY,
  tenant_id uuid NOT NULL,
  table_name text NOT NULL,
  operation char(1) NOT NULL CHECK (operation IN ('I','U','D')),
  record_key text NOT NULL,
  payload jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  published_at timestamptz,
  claimed_at timestamptz,
  claim_token uuid,
  attempts integer NOT NULL DEFAULT 0,
  last_error text
);

CREATE INDEX IF NOT EXISTS firestore_outbox_pending
  ON vant.firestore_outbox (published_at, claimed_at, id)
  WHERE published_at IS NULL;

CREATE OR REPLACE FUNCTION vant.enqueue_firestore_outbox()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path=vant,pg_catalog
AS $$
DECLARE
  row_data jsonb;
  tenant uuid;
  record_key text;
BEGIN
  row_data := CASE WHEN TG_OP = 'DELETE' THEN to_jsonb(OLD) ELSE to_jsonb(NEW) END;
  IF NOT (row_data ? 'tenant_id') OR row_data->>'tenant_id' IS NULL THEN
    RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
  END IF;

  tenant := (row_data->>'tenant_id')::uuid;
  record_key := COALESCE(row_data->>'id', md5(row_data::text));

  INSERT INTO vant.firestore_outbox
    (tenant_id, table_name, operation, record_key, payload)
  VALUES
    (tenant, TG_TABLE_NAME, substr(TG_OP, 1, 1), record_key, row_data);

  RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
END;
$$;

DO $$
DECLARE item record;
BEGIN
  FOR item IN
    SELECT DISTINCT c.table_name
    FROM information_schema.columns c
    WHERE c.table_schema='vant'
      AND c.column_name='tenant_id'
      AND c.table_name <> 'firestore_outbox'
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS firestore_outbox_sync ON vant.%I', item.table_name);
    EXECUTE format(
      'CREATE TRIGGER firestore_outbox_sync AFTER INSERT OR UPDATE OR DELETE ON vant.%I FOR EACH ROW EXECUTE FUNCTION vant.enqueue_firestore_outbox()',
      item.table_name
    );
  END LOOP;
END $$;

GRANT SELECT, INSERT, UPDATE ON vant.firestore_outbox TO vant_app;
GRANT USAGE, SELECT ON SEQUENCE vant.firestore_outbox_id_seq TO vant_app;
