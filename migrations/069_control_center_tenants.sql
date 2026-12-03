CREATE OR REPLACE FUNCTION vant.control_center_tenants()
RETURNS SETOF jsonb
LANGUAGE sql
SECURITY DEFINER
SET search_path=vant,pg_catalog
AS $$
 SELECT jsonb_build_object(
   'id',t.id,
   'name',t.name,
   'created_at',t.created_at,
   'active_members',(SELECT count(*) FROM members m WHERE m.tenant_id=t.id AND m.active),
   'open_deals',(SELECT count(*) FROM deals d WHERE d.tenant_id=t.id AND d.status='open')
 )
 FROM tenants t
 ORDER BY t.name,t.id;
$$;
REVOKE ALL ON FUNCTION vant.control_center_tenants() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION vant.control_center_tenants() TO vant_app;
