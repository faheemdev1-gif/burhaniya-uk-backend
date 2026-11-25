import {resolve} from 'node:path';
import {MongoClient} from 'mongodb';
import {planMigration,applyMigration} from '../src/migration.mjs';
const apply=process.argv.includes('--apply');
try{
 const plan=await planMigration({sqlitePath:process.env.MIGRATION_SQLITE_PATH||process.env.SQLITE_PATH||'data/site.sqlite',mediaDir:resolve(process.env.MEDIA_DIR||'data/uploads')});
 console.log('Source checked (read-only):',JSON.stringify(plan.summary,null,2));
 if(!apply){console.log('Dry run only. To import into an EMPTY MongoDB database, set MIGRATION_MONGODB_URI and run npm run migrate.');process.exitCode=0;}
 else{
  if(!process.env.MIGRATION_MONGODB_URI)throw Error('Set MIGRATION_MONGODB_URI in your private .env file. This command never guesses a destination.');
  const client=new MongoClient(process.env.MIGRATION_MONGODB_URI,{maxPoolSize:5,serverSelectionTimeoutMS:10000});
  try{await client.connect();await applyMigration(client,process.env.MONGODB_DB||'burhaniya_uk',plan.records);console.log('Migration complete and record count verified. Existing administrator email and password are preserved. Sign in again on the deployed website.');}finally{await client.close();}
 }
}catch(error){console.error(error.message?.startsWith('Current images')||error.message?.startsWith('No administrator')||error.message?.startsWith('Target database')||error.message?.startsWith('Set MIGRATION')?error.message:'Migration could not complete. Check the source paths, Atlas network access, database user and transaction support. No credentials are printed.');process.exitCode=1;}
