const configuredOrigins=value=>(value||'http://localhost:5173').split(',').map(origin=>origin.trim()).filter(Boolean);
const privateNetworkHost=host=>{
 if(host==='localhost'||host==='127.0.0.1'||host==='[::1]')return true;
 const parts=host.split('.').map(Number);
 return parts.length===4&&parts.every(part=>Number.isInteger(part)&&part>=0&&part<=255)&&(parts[0]===10||parts[0]===127||parts[0]===192&&parts[1]===168||parts[0]===172&&parts[1]>=16&&parts[1]<=31);
};

export function allowedOrigin(origin,value){
 const origins=configuredOrigins(value);
 if(!origin||origins.includes(origin))return true;
 if(process.env.NODE_ENV==='production')return false;
 try{
  const candidate=new URL(origin);
  if(candidate.protocol!=='http:'||!/^517[3-9]$/.test(candidate.port))return false;
  return privateNetworkHost(candidate.hostname)||origins.some(allowed=>{const base=new URL(allowed);return base.protocol===candidate.protocol&&base.hostname===candidate.hostname&&/^517[3-9]$/.test(base.port);});
 }catch{return false;}
}
