import {randomUUID} from 'node:crypto';
import {service,wrap,authenticate,requireRole,failure,uuid} from '../../common/http.js';
import {normalizeEmail,validEmail,validPassword,hashPassword} from '../../auth/src/security.js';

const {app,pool,start}=service('admin-management');
app.use('/api/admin-management',authenticate(),requireRole('admin'));
const publicColumns='id,name,email,role,is_active AS "isActive",created_at AS "createdAt"';
const roles=['user','admin'];

app.get('/api/admin-management/users',wrap(async(_req,res)=>{
 const {rows}=await pool.query(`SELECT ${publicColumns} FROM identity.users WHERE removed_at IS NULL ORDER BY created_at DESC,id`);res.json({users:rows});
}));
app.post('/api/admin-management/users',wrap(async(req,res)=>{
 const {name,password,role='user'}=req.body||{},email=normalizeEmail(req.body?.email);
 if(typeof name!=='string'||name.trim().length<2||name.trim().length>100||!validEmail(email)||!validPassword(password)||!roles.includes(role))throw failure(400,'Provide a name, valid email, 8–128 character password, and user or admin role.');
 try{
  const {rows}=await pool.query(`INSERT INTO identity.users(id,name,email,password_hash,role) VALUES($1,$2,$3,$4,$5) RETURNING ${publicColumns}`,[randomUUID(),name.trim(),email,await hashPassword(password),role]);
  res.status(201).json(rows[0]);
 }catch(error){if(error.code==='23505')throw failure(409,'An account with this email already exists.');throw error;}
}));
app.patch('/api/admin-management/users/:id',wrap(async(req,res)=>{
 if(!uuid(req.params.id))throw failure(404,'Account not found.');
 const input=req.body||{};
 if(!Object.keys(input).length||Object.keys(input).some(key=>!['role','isActive'].includes(key))||input.role!==undefined&&!roles.includes(input.role)||input.isActive!==undefined&&typeof input.isActive!=='boolean')throw failure(400,'Provide a valid role and/or active status.');
 const client=await pool.connect();
 try{
  await client.query('BEGIN');await client.query('SELECT pg_advisory_xact_lock(27118)');
  const current=(await client.query('SELECT id,role,is_active,removed_at FROM identity.users WHERE id=$1 FOR UPDATE',[req.params.id])).rows[0];
  if(!current||current.removed_at)throw failure(404,'Account not found.');
  const role=input.role??current.role,isActive=input.isActive??current.is_active;
  if(current.role==='admin'&&current.is_active&&(!isActive||role!=='admin')){
   const count=Number((await client.query("SELECT COUNT(*) FROM identity.users WHERE role='admin' AND is_active=true AND removed_at IS NULL")).rows[0].count);
   if(count<=1)throw failure(409,'The last active administrator cannot be suspended or demoted.');
  }
  const updated=(await client.query(`UPDATE identity.users SET role=$2,is_active=$3,credential_version=credential_version+1 WHERE id=$1 RETURNING ${publicColumns}`,[req.params.id,role,isActive])).rows[0];
  await client.query('DELETE FROM identity.sessions WHERE user_id=$1',[req.params.id]);
  await client.query('DELETE FROM identity.action_tokens WHERE user_id=$1',[req.params.id]);
  await client.query('COMMIT');res.json(updated);
 }catch(error){await client.query('ROLLBACK');throw error;}finally{client.release();}
}));
app.delete('/api/admin-management/users/:id',wrap(async(req,res)=>{
 if(!uuid(req.params.id))throw failure(404,'Account not found.');
 const client=await pool.connect();
 try{
  await client.query('BEGIN');await client.query('SELECT pg_advisory_xact_lock(27118)');
  const current=(await client.query('SELECT id,role,is_active,removed_at FROM identity.users WHERE id=$1 FOR UPDATE',[req.params.id])).rows[0];
  if(!current||current.removed_at)throw failure(404,'Account not found.');
  if(current.role==='admin'&&current.is_active){
   const count=Number((await client.query("SELECT COUNT(*) FROM identity.users WHERE role='admin' AND is_active=true AND removed_at IS NULL")).rows[0].count);
   if(count<=1)throw failure(409,'The last active administrator cannot be removed.');
  }
  // Preserve booking and profile history; removal revokes access and hides the account from the active directory.
  await client.query('UPDATE identity.users SET is_active=false,removed_at=NOW(),credential_version=credential_version+1 WHERE id=$1',[req.params.id]);
  await client.query('DELETE FROM identity.sessions WHERE user_id=$1',[req.params.id]);
  await client.query('DELETE FROM identity.action_tokens WHERE user_id=$1',[req.params.id]);
  await client.query('COMMIT');res.json({ok:true,removed:true});
 }catch(error){await client.query('ROLLBACK');throw error;}finally{client.release();}
}));
start();
