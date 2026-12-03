CREATE OR REPLACE FUNCTION vant.control_center_deactivate_member(target_tenant uuid,target_member uuid,request_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path=vant,pg_catalog
AS $$
DECLARE
 member_role text;
 member_active boolean;
 active_owners bigint;
 sessions_revoked integer;
BEGIN
 SELECT role,active INTO member_role,member_active FROM members WHERE tenant_id=target_tenant AND id=target_member;
 IF NOT FOUND THEN RETURN jsonb_build_object('updated',false,'reason','not_found'); END IF;
 IF NOT member_active THEN RETURN jsonb_build_object('updated',false,'reason','already_inactive','member_id',target_member); END IF;
 IF member_role='owner' THEN
  SELECT count(*) INTO active_owners FROM members WHERE tenant_id=target_tenant AND role='owner' AND active;
  IF active_owners<=1 THEN RETURN jsonb_build_object('updated',false,'reason','last_owner','member_id',target_member); END IF;
 END IF;
 UPDATE members SET active=false WHERE tenant_id=target_tenant AND id=target_member;
 DELETE FROM sessions WHERE tenant_id=target_tenant AND member_id=target_member;
 GET DIAGNOSTICS sessions_revoked=ROW_COUNT;
 INSERT INTO audit(tenant_id,actor_id,action,object_id,request_id)
 VALUES(target_tenant,NULL,'control_center.member.deactivated',target_member::text,request_id);
 RETURN jsonb_build_object('updated',true,'member_id',target_member,'sessions_revoked',sessions_revoked);
END;
$$;
REVOKE ALL ON FUNCTION vant.control_center_deactivate_member(uuid,uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION vant.control_center_deactivate_member(uuid,uuid,uuid) TO vant_app;
