CREATE OR REPLACE FUNCTION vant.control_center_audit(requested_limit integer DEFAULT 50)
RETURNS SETOF jsonb
LANGUAGE sql
SECURITY DEFINER
SET search_path=vant,pg_catalog
AS $$
 SELECT jsonb_build_object(
   'tenant_id',a.tenant_id,
   'action',a.action,
   'object_id',a.object_id,
   'request_id',a.request_id,
   'created_at',a.created_at
 )
 FROM audit a
 ORDER BY a.created_at DESC,a.id DESC
 LIMIT greatest(1,least(requested_limit,100));
$$;
REVOKE ALL ON FUNCTION vant.control_center_audit(integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION vant.control_center_audit(integer) TO vant_app;
