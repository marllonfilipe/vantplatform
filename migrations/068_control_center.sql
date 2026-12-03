CREATE OR REPLACE FUNCTION vant.control_center_overview()
RETURNS jsonb
LANGUAGE sql
SECURITY DEFINER
SET search_path=vant,pg_catalog
AS $$
 SELECT jsonb_build_object(
   'tenants',(SELECT count(*) FROM tenants),
   'active_members',(SELECT count(*) FROM members WHERE active),
   'open_deals',(SELECT count(*) FROM deals WHERE status='open'),
   'audit_last_24h',(SELECT count(*) FROM audit WHERE created_at>=now()-interval '24 hours')
 );
$$;
REVOKE ALL ON FUNCTION vant.control_center_overview() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION vant.control_center_overview() TO vant_app;
