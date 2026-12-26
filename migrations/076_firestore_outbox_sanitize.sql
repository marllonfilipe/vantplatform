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
