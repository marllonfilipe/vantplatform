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
  IF TG_TABLE_NAME IN ('sessions','rate_limits','firestore_outbox') THEN
    RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
  END IF;

  row_data := CASE WHEN TG_OP = 'DELETE' THEN to_jsonb(OLD) ELSE to_jsonb(NEW) END;
  row_data := row_data - ARRAY['password_hash','token_hash','access_token','refresh_token','service_account_json'];

  IF TG_TABLE_NAME = 'tenants' THEN
    tenant := (row_data->>'id')::uuid;
    row_data := row_data || jsonb_build_object('tenant_id', tenant::text);
  ELSE
    IF NOT (row_data ? 'tenant_id') OR row_data->>'tenant_id' IS NULL THEN
      RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
    END IF;
    tenant := (row_data->>'tenant_id')::uuid;
  END IF;

  SELECT string_agg(COALESCE(row_data->>attribute.attname, ''), '--' ORDER BY key_part.ordinality)
    INTO record_key
    FROM pg_index index_info
    CROSS JOIN LATERAL unnest(index_info.indkey) WITH ORDINALITY key_part(attnum, ordinality)
    JOIN pg_attribute attribute
      ON attribute.attrelid=index_info.indrelid
     AND attribute.attnum=key_part.attnum
   WHERE index_info.indrelid=TG_RELID
     AND index_info.indisprimary;

  record_key := COALESCE(record_key, row_data->>'id', md5(row_data::text));

  INSERT INTO vant.firestore_outbox
    (tenant_id, table_name, operation, record_key, payload)
  VALUES
    (tenant, TG_TABLE_NAME, substr(TG_OP, 1, 1), record_key, row_data);

  RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
END;
$$;

DROP TRIGGER IF EXISTS firestore_outbox_sync ON vant.tenants;
CREATE TRIGGER firestore_outbox_sync
AFTER INSERT OR UPDATE OR DELETE ON vant.tenants
FOR EACH ROW EXECUTE FUNCTION vant.enqueue_firestore_outbox();
