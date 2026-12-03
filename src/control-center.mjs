import {timingSafeEqual} from 'node:crypto';
import {digest} from './security.mjs';
import {reject} from './http.mjs';

const path='/api/v1/control-center/overview';

function authorized(headers){
 const configured=process.env.VANT_CONTROL_CENTER_KEY;
 const supplied=headers['x-vant-control-key'];
 if(typeof configured!=='string'||configured.length<24||typeof supplied!=='string')return false;
 const expected=Buffer.from(digest(configured));
 const received=Buffer.from(digest(supplied));
 return expected.length===received.length&&timingSafeEqual(expected,received);
}

export async function controlCenterRoutes({pool,url,method,headers}){
 if(url.pathname!==path)return;
 if(method!=='GET')reject(405,'method','Método indisponível.');
 if(!authorized(headers))reject(401,'control_center_auth','Credencial administrativa inválida.');
 const {rows}=await pool.query('SELECT vant.control_center_overview() AS summary');
 return [200,{summary:rows[0].summary}];
}
