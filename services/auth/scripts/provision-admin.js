import pg from 'pg';
import {provisionInitialAdmin} from '../src/provision-admin.js';

if(!process.env.DATABASE_URL){
 console.error('Set DATABASE_URL before provisioning the initial admin account.');
 process.exit(1);
}
if(!process.env.ADMIN_EMAIL||!process.env.ADMIN_PASSWORD){
 console.error('Set ADMIN_EMAIL and ADMIN_PASSWORD in your ignored local .env before provisioning.');
 process.exit(1);
}

const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
try{
 const result=await provisionInitialAdmin(pool,{email:process.env.ADMIN_EMAIL,password:process.env.ADMIN_PASSWORD});
 console.log(result.status==='created'?'Initial admin account created.': 'An admin account with ADMIN_EMAIL already exists; credentials and role were left unchanged.');
}catch(error){
 console.error(error.message);
 process.exitCode=1;
}finally{
 await pool.end();
}
