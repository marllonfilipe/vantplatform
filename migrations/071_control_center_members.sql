CREATE OR REPLACE FUNCTION vant.control_center_tenant_members(target_tenant uuid)
RETURNS SETOF jsonb
LANGUAGE sql
SECURITY DEFINER
SET search_path=vant,pg_catalog
AS $$
 SELECT jsonb_build_object(
   'id',m.id,
   'name',m.name,
   'email',m.email,
   'role',m.role,
   'active',m.active
 )
 FROM members m
 WHERE m.tenant_id=target_tenant
 ORDER BY m.name,m.id;
$$;
REVOKE ALL ON FUNCTION vant.control_center_tenant_members(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION vant.control_center_tenant_members(uuid) TO vant_app;
