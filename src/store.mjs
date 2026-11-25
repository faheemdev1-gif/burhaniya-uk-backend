import {mkdirSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
export const conflict=()=>Object.assign(new Error('This record changed. Reload the latest draft before saving.'),{status:409});
const clean=data=>{const {_revision,...value}=data;return value;};
export async function openStore(env=process.env){
 if(env.VERCEL&&!env.MONGODB_URI)throw Error('Set MONGODB_URI before deploying. SQLite cannot persist on Vercel.');
 if(env.MONGODB_URI){
  const {MongoClient}=await import('mongodb');const client=new MongoClient(env.MONGODB_URI,{maxPoolSize:10,minPoolSize:0,maxIdleTimeMS:60000,serverSelectionTimeoutMS:10000});await client.connect();
  const col=client.db(env.MONGODB_DB||'burhaniya_uk').collection('records');await col.createIndex({bucket:1,id:1},{unique:true});
  async function put(bucket,id,data,expected,session){
   try{let result;if(expected===0){await col.insertOne({bucket,id,data:clean(data),revision:1},{session});result={data:clean(data),revision:1};}
    else result=await col.findOneAndUpdate({bucket,id,...(expected===undefined?{}:{revision:expected})},{$set:{data:clean(data)},$inc:{revision:1}},{upsert:expected===undefined,returnDocument:'after',session});
    if(!result)throw conflict();return {...result.data,_revision:result.revision};
   }catch(error){if(error.code===11000)throw conflict();throw error;}
  }
  return {async get(bucket,id){const r=await col.findOne({bucket,id});return r?{...r.data,_revision:r.revision}:null;},
   async list(bucket){return(await col.find({bucket}).sort({_id:-1}).limit(5000).toArray()).map(r=>({...r.data,_revision:r.revision}));},put,
   async batch(writes){return client.withSession(session=>session.withTransaction(async()=>{const results=[];for(const w of writes)results.push(await put(w.bucket,w.id,w.data,w.expected,session));return results;}));},
   async remove(bucket,id){await col.deleteOne({bucket,id});},async close(){await client.close();}};
 }
 const {DatabaseSync}=await import('node:sqlite');const path=env.SQLITE_PATH||resolve('data/site.sqlite');if(path!==':memory:')mkdirSync(dirname(path),{recursive:true});
 const db=new DatabaseSync(path);db.exec('PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS records(bucket TEXT,id TEXT,data TEXT,revision INTEGER NOT NULL,PRIMARY KEY(bucket,id))');
 function get(bucket,id){const r=db.prepare('SELECT data,revision FROM records WHERE bucket=? AND id=?').get(bucket,id);return r?{...JSON.parse(r.data),_revision:r.revision}:null;}
 function put(bucket,id,data,expected){const json=JSON.stringify(clean(data));
  if(expected===undefined)db.prepare('INSERT INTO records VALUES(?,?,?,1) ON CONFLICT(bucket,id) DO UPDATE SET data=excluded.data,revision=revision+1').run(bucket,id,json);
  else if(expected===0){try{db.prepare('INSERT INTO records VALUES(?,?,?,1)').run(bucket,id,json);}catch{throw conflict();}}
  else if(!db.prepare('UPDATE records SET data=?,revision=revision+1 WHERE bucket=? AND id=? AND revision=?').run(json,bucket,id,expected).changes)throw conflict();
  return get(bucket,id);
 }
 return {async get(bucket,id){return get(bucket,id);},async list(bucket){return db.prepare('SELECT data,revision FROM records WHERE bucket=? ORDER BY rowid DESC LIMIT 5000').all(bucket).map(r=>({...JSON.parse(r.data),_revision:r.revision}));},async put(...args){return put(...args);},
  async batch(writes){db.exec('BEGIN IMMEDIATE');try{const results=writes.map(w=>put(w.bucket,w.id,w.data,w.expected));db.exec('COMMIT');return results;}catch(error){db.exec('ROLLBACK');throw error;}},
  async remove(bucket,id){db.prepare('DELETE FROM records WHERE bucket=? AND id=?').run(bucket,id);},async close(){db.close();}};
}
