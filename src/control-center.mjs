import {timingSafeEqual} from 'node:crypto';
import {digest} from './security.mjs';
import {reject} from './http.mjs';

const overviewPath='/api/v1/control-center/overview';
const tenantsPath='/api/v1/control-center/tenants';

function authorized(headers){
 const configured=process.env.VANT_CONTROL_CENTER_KEY;
 const supplied=headers['x-vant-control-key'];
 if(typeof configured!=='string'||configured.length<24||typeof supplied!=='string')return false;
 const expected=Buffer.from(digest(configured));
 const received=Buffer.from(digest(supplied));
 return expected.length===received.length&&timingSafeEqual(expected,received);
}

export async function controlCenterRoutes({pool,url,method,headers}){
 if(![overviewPath,tenantsPath].includes(url.pathname))return;
 if(method!=='GET')reject(405,'method','Método indisponível.');
 if(!authorized(headers))reject(401,'control_center_auth','Credencial administrativa inválida.');
 if(url.pathname===overviewPath){
  const {rows}=await pool.query('SELECT vant.control_center_overview() AS summary');
  return [200,{summary:rows[0].summary}];
 }
 const {rows}=await pool.query("SELECT vant.control_center_tenants() AS item ORDER BY item->>'name'");
 return [200,{items:rows.map(row=>row.item)}];
}
