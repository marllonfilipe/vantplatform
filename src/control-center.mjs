import {timingSafeEqual} from 'node:crypto';
import {digest,isUuid} from './security.mjs';
import {reject} from './http.mjs';

const overviewPath='/api/v1/control-center/overview';
const tenantsPath='/api/v1/control-center/tenants';
const auditPath='/api/v1/control-center/audit';
const membersPattern=/^\/api\/v1\/control-center\/tenants\/([\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12})\/members$/i;

function authorized(headers){
 const configured=process.env.VANT_CONTROL_CENTER_KEY;
 const supplied=headers['x-vant-control-key'];
 if(typeof configured!=='string'||configured.length<24||typeof supplied!=='string')return false;
 const expected=Buffer.from(digest(configured));
 const received=Buffer.from(digest(supplied));
 return expected.length===received.length&&timingSafeEqual(expected,received);
}

export async function controlCenterRoutes({pool,url,method,headers}){
 const memberMatch=url.pathname.match(membersPattern);
 if(![overviewPath,tenantsPath,auditPath].includes(url.pathname)&&!memberMatch)return;
 if(method!=='GET')reject(405,'method','Método indisponível.');
 if(!authorized(headers))reject(401,'control_center_auth','Credencial administrativa inválida.');
 if(url.pathname===overviewPath){
  const {rows}=await pool.query('SELECT vant.control_center_overview() AS summary');
  return [200,{summary:rows[0].summary}];
 }
 if(url.pathname===tenantsPath){
  const {rows}=await pool.query('SELECT vant.control_center_tenants() AS item');
  return [200,{items:rows.map(row=>row.item)}];
 }
 if(url.pathname===auditPath){
  const rawLimit=Number(url.searchParams.get('limit')??'50');
  const limit=Number.isInteger(rawLimit)?Math.max(1,Math.min(rawLimit,100)):50;
  const {rows}=await pool.query('SELECT vant.control_center_audit($1) AS item',[limit]);
  return [200,{items:rows.map(row=>row.item)}];
 }
 if(!isUuid(memberMatch[1]))reject(400,'tenant','Tenant inválido.');
 const {rows}=await pool.query('SELECT vant.control_center_tenant_members($1) AS item',[memberMatch[1]]);
 return [200,{items:rows.map(row=>row.item)}];
}
