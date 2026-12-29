import {handler} from '../server/api.js';
import {settings} from '../server/config.js';
import {openStore,clean} from '../server/db.js';
import {installSchema} from '../scripts/schema.js';
let ready, nextClean=0;
async function connect(){
 const cfg=settings({...process.env,NODE_ENV:'production',ACADEMIC:'1',BILLING_MODE:'sandbox',RESEND_API_KEY:'',APP_URL:'https://edusync-lms-academic.vercel.app',DB_NAME:'edusync_lms'});
 if(!cfg.db.ca || !cfg.db.host.endsWith('.aivencloud.com'))throw Error('Missing TLS configuration');
 await installSchema(cfg.db);
 const db=await openStore(cfg.db);
 return {db,serve:handler(db,cfg,(_,r)=>{r.statusCode=404;r.end()})};
}
export default async function lms(req,res){
 try{
 const {db,serve}=await (ready??=connect().catch(e=>{ready=null;throw e}));
 if(Date.now()>nextClean){nextClean=Date.now()+60000;await db.atomic(tx=>clean(tx))}
 const url=new URL(req.url,'https://localhost');
 if(url.pathname==='/api/lms')req.url='/api/'+(url.searchParams.get('route')||'');
 return await serve(req,res);
 }catch(e){console.error('LMS initialization',e.code||e.name);res.statusCode=503;res.end(JSON.stringify({error:'Study database temporarily unavailable.'}))}
}
