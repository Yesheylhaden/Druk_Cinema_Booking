import {service,wrap,authenticate,requireRole,failure,uuid} from '../../common/http.js';

const {app,pool,start}=service('promotions');
const campaignTypes=['seasonal','member','event','other'];
const statuses=['draft','active','paused','ended'];
const present=row=>({id:row.id,name:row.name,description:row.description,campaignType:row.campaign_type,startsAt:row.starts_at,endsAt:row.ends_at,status:row.status,createdAt:row.created_at,updatedAt:row.updated_at});
function validate(input,partial=false){
 const fields={};
 if(!partial||input.name!==undefined){if(typeof input.name!=='string'||!input.name.trim()||input.name.trim().length>100)throw failure(400,'Campaign name must contain 1–100 characters.');fields.name=input.name.trim();}
 if(!partial||input.description!==undefined){if(input.description!==undefined&&typeof input.description!=='string'||String(input.description||'').length>2000)throw failure(400,'Campaign description must be at most 2,000 characters.');fields.description=input.description||'';}
 if(!partial||input.campaignType!==undefined){if(!campaignTypes.includes(input.campaignType))throw failure(400,'Choose a supported campaign type.');fields.campaign_type=input.campaignType;}
 if(!partial||input.startsAt!==undefined){if(!Number.isFinite(Date.parse(input.startsAt)))throw failure(400,'Enter a valid campaign start date.');fields.starts_at=new Date(input.startsAt).toISOString();}
 if(!partial||input.endsAt!==undefined){if(!Number.isFinite(Date.parse(input.endsAt)))throw failure(400,'Enter a valid campaign end date.');fields.ends_at=new Date(input.endsAt).toISOString();}
 if(!partial||input.status!==undefined){if(!statuses.includes(input.status))throw failure(400,'Choose a supported campaign status.');fields.status=input.status;}
 return fields;
}
app.get('/api/promotions/manage',authenticate(),requireRole('admin'),wrap(async(_req,res)=>{
 const {rows}=await pool.query('SELECT * FROM promotion.campaigns ORDER BY starts_at DESC,created_at DESC');res.json(rows.map(present));
}));
app.get('/api/promotions',wrap(async(_req,res)=>{
 const {rows}=await pool.query("SELECT * FROM promotion.campaigns WHERE status='active' AND starts_at<=NOW() AND ends_at>NOW() ORDER BY starts_at");res.json(rows.map(present));
}));
app.post('/api/promotions',authenticate(),requireRole('admin'),wrap(async(req,res)=>{
 const fields=validate(req.body||{});
 if(Date.parse(fields.ends_at)<=Date.parse(fields.starts_at))throw failure(400,'Campaign end must be after its start.');
 const {rows}=await pool.query('INSERT INTO promotion.campaigns(name,description,campaign_type,starts_at,ends_at,status,created_by) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING *',[fields.name,fields.description,fields.campaign_type,fields.starts_at,fields.ends_at,fields.status,req.account.id]);
 res.status(201).json(present(rows[0]));
}));
app.patch('/api/promotions/:id',authenticate(),requireRole('admin'),wrap(async(req,res)=>{
 if(!uuid(req.params.id))throw failure(404,'Campaign not found.');
 const input=req.body||{};if(!Object.keys(input).length||Object.keys(input).some(key=>!['name','description','campaignType','startsAt','endsAt','status'].includes(key)))throw failure(400,'Provide supported campaign fields to update.');
 const fields=validate(input,true),current=(await pool.query('SELECT * FROM promotion.campaigns WHERE id=$1',[req.params.id])).rows[0];
 if(!current)throw failure(404,'Campaign not found.');
 const merged={...current,...fields};if(Date.parse(merged.ends_at)<=Date.parse(merged.starts_at))throw failure(400,'Campaign end must be after its start.');
 const columns=Object.keys(fields);const values=columns.map(column=>fields[column]);
 const set=columns.map((column,index)=>`${column}=$${index+1}`);set.push('updated_at=NOW()');values.push(req.params.id);
 const {rows}=await pool.query(`UPDATE promotion.campaigns SET ${set.join(',')} WHERE id=$${values.length} RETURNING *`,values);res.json(present(rows[0]));
}));
start();
