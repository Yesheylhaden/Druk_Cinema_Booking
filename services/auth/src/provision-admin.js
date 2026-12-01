import {randomUUID} from 'node:crypto';
import {normalizeEmail,validEmail,validPassword,hashPassword} from './security.js';

export async function provisionInitialAdmin(pool,{email:emailInput,password}={}){
 const email=normalizeEmail(emailInput);
 if(!validEmail(email))throw new Error('Set ADMIN_EMAIL to a valid email address.');
 if(!validPassword(password))throw new Error('Set ADMIN_PASSWORD to a password of 8–128 characters.');

 const client=await pool.connect();
 try{
  await client.query('BEGIN');
  const existing=await client.query('SELECT role FROM identity.users WHERE email=$1 FOR UPDATE',[email]);
  if(existing.rows.length){
   if(existing.rows[0].role!=='admin')throw new Error('An account with ADMIN_EMAIL already exists without the admin role. No account was changed.');
   await client.query('COMMIT');
   return {status:'already-admin'};
  }
  const passwordHash=await hashPassword(password);
  const inserted=await client.query(
   "INSERT INTO identity.users(id,name,email,password_hash,role) VALUES($1,$2,$3,$4,'admin') ON CONFLICT(email) DO NOTHING RETURNING id",
   [randomUUID(),'Administrator',email,passwordHash]
  );
  if(inserted.rows.length){
   await client.query('COMMIT');
   return {status:'created'};
  }
  // Another provisioner may have inserted the email while we were hashing.
  const raced=await client.query('SELECT role FROM identity.users WHERE email=$1 FOR UPDATE',[email]);
  if(raced.rows[0]?.role!=='admin')throw new Error('An account with ADMIN_EMAIL already exists without the admin role. No account was changed.');
  await client.query('COMMIT');
  return {status:'already-admin'};
 }catch(error){
  await client.query('ROLLBACK');
  throw error;
 }finally{
  client.release();
 }
}
