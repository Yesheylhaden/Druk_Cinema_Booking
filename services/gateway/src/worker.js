import {resolveRoute} from './routes.js';
const privateNetworkHost=host=>{if(host==='localhost'||host==='127.0.0.1'||host==='[::1]')return true;const parts=host.split('.').map(Number);return parts.length===4&&parts.every(part=>Number.isInteger(part)&&part>=0&&part<=255)&&(parts[0]===10||parts[0]===127||parts[0]===192&&parts[1]===168||parts[0]===172&&parts[1]>=16&&parts[1]<=31);};
const developmentViteOrigin=(origin,env)=>{if(env.NODE_ENV==='production')return false;try{const url=new URL(origin);return url.protocol==='http:'&&/^517[3-9]$/.test(url.port)&&privateNetworkHost(url.hostname);}catch{return false;}};
export default {async fetch(request,env){
 const origin=request.headers.get('Origin'),origins=(env.FRONTEND_ORIGIN||'').split(',').map(value=>value.trim()).filter(Boolean);
 if(origin&&!origins.includes(origin)&&!developmentViteOrigin(origin,env))return new Response('Origin not allowed',{status:403});
 const headers={'Access-Control-Allow-Origin':origin||origins[0],'Access-Control-Allow-Credentials':'true','Access-Control-Allow-Methods':'GET, POST, PUT, PATCH, DELETE, OPTIONS','Access-Control-Allow-Headers':'Content-Type',Vary:'Origin','Cache-Control':'no-store'};
 if(request.method==='OPTIONS')return new Response(null,{status:204,headers});
 const url=new URL(request.url),route=resolveRoute(url.pathname,request.method);
 if(route.status)return Response.json({error:route.status===405?'Method not allowed':'Not found'},{status:route.status,headers});
 const base=env[route.service.toUpperCase().replaceAll('-','_')+'_URL'];if(!base)return Response.json({error:'Service origin is not configured.'},{status:503,headers});
 try{
  const forwarded=new Headers();for(const name of ['Content-Type','Cookie','Origin','Sec-Fetch-Site']){const value=request.headers.get(name);if(value)forwarded.set(name,value);}
  const result=await fetch(new URL(route.path+url.search,base),{method:request.method,headers:forwarded,body:['POST','PUT','PATCH','DELETE'].includes(request.method)?request.body:undefined,signal:AbortSignal.timeout(25000)});
  const outgoing=new Headers(result.headers);Object.entries(headers).forEach(([key,value])=>outgoing.set(key,value));return new Response(result.body,{status:result.status,headers:outgoing});
 }catch{return Response.json({error:'Service unavailable'},{status:503,headers});}
}};
