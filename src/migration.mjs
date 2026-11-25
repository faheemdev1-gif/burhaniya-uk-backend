import {DatabaseSync} from 'node:sqlite';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {uploadedId,mediaPath} from './media-model.mjs';

function normalise(value,ids){
 if(typeof value==='string'){const id=uploadedId(value);if(id)ids.add(id);return mediaPath(value);}
 if(Array.isArray(value))return value.map(v=>normalise(v,ids));
 if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).map(([k,v])=>[k,normalise(v,ids)]));
 return value;
}
// The source is opened read-only; never create a blank database by mistake.
export async function planMigration({sqlitePath,mediaDir}){
 const db=new DatabaseSync(resolve(sqlitePath),{readOnly:true});
 let rows;try{rows=db.prepare('SELECT bucket,id,data,revision FROM records ORDER BY bucket,id').all();}finally{db.close();}
 const records=[],currentIds=new Set(),historicIds=new Set(),counts={},skipped={};
 for(const row of rows){
  if(['sessions','reset'].includes(row.bucket)){skipped[row.bucket]=(skipped[row.bucket]||0)+1;continue;}
  let data=JSON.parse(row.data);
  if(['content','revisions'].includes(row.bucket))data=normalise(data,row.bucket==='content'?currentIds:historicIds);
  if(row.bucket==='outbox'&&data.status!=='sent')data={...data,migrationPreviousStatus:data.status,status:'migration_hold',leaseUntil:0};
  records.push({bucket:row.bucket,id:row.id,data,revision:row.revision});
 }
 const assets=new Set(records.filter(r=>r.bucket==='media'&&r.data.base64).map(r=>r.id)),missing=[],warnings=[];
 for(const id of new Set([...currentIds,...historicIds])){
  if(assets.has(id))continue;
  try{
   const bytes=await readFile(resolve(mediaDir,id));
   const old=records.findIndex(r=>r.bucket==='media'&&r.id===id);if(old>=0)records.splice(old,1);
   records.push({bucket:'media',id,data:{id,base64:bytes.toString('base64'),mime:'image/webp',importedAt:new Date().toISOString()},revision:1});assets.add(id);
  }catch(error){if(error.code!=='ENOENT')throw error;(currentIds.has(id)?missing:warnings).push(id);}
 }
 if(missing.length)throw Error('Current images are missing from both the database and uploads directory. Restore or replace these files before migration: '+missing.join(', '));
 for(const record of records)counts[record.bucket]=(counts[record.bucket]||0)+1;
 if(!counts.users)throw Error('No administrator account found. Use the existing backend database, or follow the fresh-install instructions.');
 return {records,summary:{records:records.length,counts,skipped,legacyImagesImported:assets.size-rows.filter(r=>r.bucket==='media'&&JSON.parse(r.data).base64).length,historicalImagesMissing:warnings}};
}
// MongoDB Atlas transactions make the import all-or-nothing. Never overwrite a live site.
export async function applyMigration(client,dbName,records){
 const col=client.db(dbName).collection('records');
 await col.createIndex({bucket:1,id:1},{unique:true});
 await client.withSession(session=>session.withTransaction(async()=>{
  if(await col.findOne({},{session}))throw Error('Target database is not empty. Choose a new database name; existing website data will not be overwritten.');
  for(let offset=0;offset<records.length;offset+=100)await col.insertMany(records.slice(offset,offset+100),{session,ordered:true});
 }));
 const actual=await col.countDocuments();if(actual!==records.length)throw Error('Migration count verification failed. Review the target database before deployment.');
}
