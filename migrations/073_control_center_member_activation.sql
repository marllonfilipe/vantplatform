CREATE OR REPLACE FUNCTION vant.control_center_activate_member(target_tenant uuid,target_member uuid,request_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path=vant,pg_catalog
AS $$
DECLARE member_active boolean;
BEGIN
 SELECT active INTO member_active FROM members WHERE tenant_id=target_tenant AND id=target_member;
 IF NOT FOUND THEN RETURN jsonb_build_object('updated',false,'reason','not_found'); END IF;
 IF member_active THEN RETURN jsonb_build_object('updated',false,'reason','already_active','member_id',target_member); END IF;
 UPDATE members SET active=true WHERE tenant_id=target_tenant AND id=target_member;
 INSERT INTO audit(tenant_id,actor_id,action,object_id,request_id) VALUES(target_tenant,NULL,'control_center.member.activated',target_member::text,request_id);
 RETURN jsonb_build_object('updated',true,'member_id',target_member);
END;
$$;
REVOKE ALL ON FUNCTION vant.control_center_activate_member(uuid,uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION vant.control_center_activate_member(uuid,uuid,uuid) TO vant_app;
