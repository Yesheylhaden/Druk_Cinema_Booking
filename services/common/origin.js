const configuredOrigins=value=>(value||'http://localhost:5173').split(',').map(origin=>origin.trim()).filter(Boolean);

export function allowedOrigin(origin,value){
 const origins=configuredOrigins(value);
 if(!origin||origins.includes(origin))return true;
 if(process.env.NODE_ENV==='production')return false;
 try{
  const candidate=new URL(origin);
  if(candidate.protocol!=='http:'||!/^517\d$/.test(candidate.port))return false;
  return origins.some(allowed=>{const base=new URL(allowed);return base.protocol===candidate.protocol&&base.hostname===candidate.hostname&&/^517\d$/.test(base.port);});
 }catch{return false;}
}
