import {test} from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import {createPool} from '../src/db.mjs';
import {createApp} from '../src/app.mjs';

test('Control Center exige identidade administrativa separada e não expõe tenant por sessão',async()=>{
 if(process.env.APP_ENV!=='test')throw Error('Exige banco exclusivo de teste.');
 const previous=process.env.VANT_CONTROL_CENTER_KEY;
 process.env.VANT_CONTROL_CENTER_KEY='control-center-test-key-2026-12-03';
 const admin=new pg.Client({connectionString:process.env.ADMIN_DATABASE_URL});await admin.connect();
 const pool=createPool(process.env.DATABASE_URL);
 const managedTenant='10000000-0000-0000-0000-000000000013',managedMember='20000000-0000-0000-0000-000000000013';
 await admin.query("INSERT INTO vant.tenants(id,name) VALUES($1,'Tenant gerenciado')",[managedTenant]);
 await admin.query("INSERT INTO vant.members(tenant_id,id,email,name,role,password_hash) VALUES($1,$2,'membro@control.invalid','Membro gerenciado','seller','hash')",[managedTenant,managedMember]);
 await admin.query("INSERT INTO vant.sessions(tenant_id,member_id,token_hash,expires_at) VALUES($1,$2,'sessao-control-center',now()+interval '1 hour')",[managedTenant,managedMember]);
 const origin='http://127.0.0.1:3191',server=createApp({pool,origin,environment:'test'});
 try{
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(3191,'127.0.0.1',resolve);});
  const request=(key)=>fetch(origin+'/api/v1/control-center/overview',{headers:key?{'x-vant-control-key':key}:{}});
  assert.equal((await request()).status,401);
  assert.equal((await request('wrong-control-center-key-2026-12-03')).status,401);
  const response=await request(process.env.VANT_CONTROL_CENTER_KEY);
  assert.equal(response.status,200);
  const body=await response.json();
  assert.equal(typeof body.summary.tenants,'number');
  assert.equal(typeof body.summary.active_members,'number');
  assert.equal(typeof body.summary.open_deals,'number');
  assert.equal(typeof body.summary.audit_last_24h,'number');
  const tenantList=await (await fetch(origin+'/api/v1/control-center/tenants',{headers:{'x-vant-control-key':process.env.VANT_CONTROL_CENTER_KEY}})).json();
  assert.ok(Array.isArray(tenantList.items));
  if(tenantList.items[0]){assert.equal(typeof tenantList.items[0].id,'string');assert.equal(typeof tenantList.items[0].active_members,'number');assert.equal(typeof tenantList.items[0].open_deals,'number');assert.equal(Object.hasOwn(tenantList.items[0],'password_hash'),false);}
  const auditList=await (await fetch(origin+'/api/v1/control-center/audit?limit=10',{headers:{'x-vant-control-key':process.env.VANT_CONTROL_CENTER_KEY}})).json();
  assert.ok(Array.isArray(auditList.items));
  if(auditList.items[0]){assert.equal(typeof auditList.items[0].tenant_id,'string');assert.equal(typeof auditList.items[0].action,'string');assert.equal(typeof auditList.items[0].created_at,'string');assert.equal(Object.hasOwn(auditList.items[0],'email'),false);}
  const memberList=await (await fetch(origin+'/api/v1/control-center/tenants/00000000-0000-0000-0000-000000000000/members',{headers:{'x-vant-control-key':process.env.VANT_CONTROL_CENTER_KEY}})).json();
  assert.ok(Array.isArray(memberList.items));
  if(memberList.items[0]){assert.equal(typeof memberList.items[0].id,'string');assert.equal(typeof memberList.items[0].role,'string');assert.equal(Object.hasOwn(memberList.items[0],'password_hash'),false);}
  const deactivate=await fetch(origin+'/api/v1/control-center/tenants/'+managedTenant+'/members/'+managedMember+'/deactivate',{method:'POST',headers:{origin,'x-vant-control-key':process.env.VANT_CONTROL_CENTER_KEY}});
  assert.equal(deactivate.status,200);
  const deactivatedBody=await deactivate.json();
  assert.equal(deactivatedBody.member.updated,true);
  assert.equal(deactivatedBody.member.member_id,managedMember);
  const memberState=await admin.query('SELECT active FROM vant.members WHERE tenant_id=$1 AND id=$2',[managedTenant,managedMember]);
  assert.equal(memberState.rows[0].active,false);
  const sessionState=await admin.query('SELECT count(*)::int AS count FROM vant.sessions WHERE tenant_id=$1 AND member_id=$2',[managedTenant,managedMember]);
  assert.equal(sessionState.rows[0].count,0);
  const auditState=await admin.query("SELECT action,object_id FROM vant.audit WHERE tenant_id=$1 ORDER BY id DESC LIMIT 1",[managedTenant]);
  assert.deepEqual(auditState.rows[0],{action:'control_center.member.deactivated',object_id:managedMember});
  const activate=await fetch(origin+'/api/v1/control-center/tenants/'+managedTenant+'/members/'+managedMember+'/activate',{method:'POST',headers:{origin,'x-vant-control-key':process.env.VANT_CONTROL_CENTER_KEY}});
  assert.equal(activate.status,200);
  const activatedBody=await activate.json();
  assert.equal(activatedBody.member.updated,true);
  assert.equal(activatedBody.member.member_id,managedMember);
  const reactivatedState=await admin.query('SELECT active FROM vant.members WHERE tenant_id=$1 AND id=$2',[managedTenant,managedMember]);
  assert.equal(reactivatedState.rows[0].active,true);
  const activationAudit=await admin.query("SELECT action,object_id FROM vant.audit WHERE tenant_id=$1 ORDER BY id DESC LIMIT 1",[managedTenant]);
  assert.deepEqual(activationAudit.rows[0],{action:'control_center.member.activated',object_id:managedMember});
 }finally{
  if(server.listening)await new Promise(resolve=>server.close(resolve));
  await pool.end();await admin.end();
  if(previous===undefined)delete process.env.VANT_CONTROL_CENTER_KEY;else process.env.VANT_CONTROL_CENTER_KEY=previous;
 }
});
