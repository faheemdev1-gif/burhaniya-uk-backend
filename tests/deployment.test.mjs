import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,mkdir,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {planMigration,applyMigration} from '../src/migration.mjs';
import {openStore} from '../src/store.mjs';
import {createApp} from '../src/app.mjs';

test('Vercel refuses ephemeral SQLite storage',async()=>{await assert.rejects(openStore({VERCEL:'1'}),/MONGODB_URI/);});
test('migration preserves account hashes and revisions, imports legacy media, excludes sessions and holds old email',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'burhaniya-migration-'));const path=join(dir,'source.sqlite'),uploads=join(dir,'uploads');await mkdir(uploads);
 const id='a'.repeat(64)+'.webp';await writeFile(join(uploads,id),Buffer.from('legacy-photo'));
 const db=new DatabaseSync(path);db.exec('CREATE TABLE records(bucket TEXT,id TEXT,data TEXT,revision INTEGER,PRIMARY KEY(bucket,id))');
 const put=(bucket,id,data,revision=7)=>db.prepare('INSERT INTO records VALUES(?,?,?,?)').run(bucket,id,JSON.stringify(data),revision);
 put('users','admin',{passwordHash:'preserved-hash',generation:9});put('sessions','old',{token:'old'});put('reset','old',{token:'old'});
 put('content','published',{content:{image:'https://old.example/media/'+id}});put('outbox','old',{status:'pending',body:'An old email'});db.close();
 try{
  const plan=await planMigration({sqlitePath:path,mediaDir:uploads});assert.equal(plan.records.length,4);assert.equal(plan.summary.legacyImagesImported,1);
  assert.deepEqual(plan.records.find(r=>r.bucket==='users'),{bucket:'users',id:'admin',data:{passwordHash:'preserved-hash',generation:9},revision:7});
  assert.equal(plan.records.find(r=>r.bucket==='content').data.content.image,'/api/media/'+id);
  assert.equal(plan.records.find(r=>r.bucket==='outbox').data.status,'migration_hold');assert(!plan.records.some(r=>r.bucket==='sessions'||r.bucket==='reset'));
  const check=new DatabaseSync(path,{readOnly:true});assert.equal(check.prepare('SELECT COUNT(*) AS n FROM records').get().n,5);check.close();
  await rm(join(uploads,id));await assert.rejects(planMigration({sqlitePath:path,mediaDir:uploads}),/Current images are missing/);
 }finally{await rm(dir,{recursive:true,force:true});}
});
test('migration refuses nonempty destinations before any writes',async()=>{
 let writes=0;const col={async createIndex(){},async findOne(){return {id:'live-content'};},async insertMany(){writes++;}};
 const client={db(){return {collection(){return col;}};},async withSession(fn){return fn({async withTransaction(fn){return fn();}});}};
 await assert.rejects(applyMigration(client,'target',[{bucket:'content'}]),/not empty/);assert.equal(writes,0);
});
test('protected cron and concurrent workers claim each email once, hold historical mail',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'burhaniya-outbox-'));const store=await openStore({SQLITE_PATH:join(dir,'site.sqlite')});
 const env={MEDIA_DIR:join(dir,'uploads'),CRON_SECRET:'offline-cron-secret',FRONTEND_URL:'https://community.example.test'};let sent=0;
 const mail={configured:true,async send(){sent++;await new Promise(r=>setTimeout(r,10));}};
 const first=await createApp({store,env,mail}),second=await createApp({store,env,mail});
 await store.put('outbox','new',{id:'new',status:'pending',to:'offline@example.test'});await store.put('outbox','history',{id:'history',status:'migration_hold'});
 const server=first.app.listen(0);await new Promise(r=>server.once('listening',r));const base='http://127.0.0.1:'+server.address().port;
 try{
  assert.equal((await fetch(base+'/api/cron/outbox')).status,401);
  await Promise.all([first.drain(),second.drain()]);assert.equal(sent,1);assert.equal((await store.get('outbox','new')).status,'sent');assert.equal((await store.get('outbox','history')).status,'migration_hold');
  const response=await fetch(base+'/api/cron/outbox',{headers:{Authorization:'Bearer offline-cron-secret'}});assert.equal(response.status,200);
 }finally{server.closeAllConnections();await new Promise(r=>server.close(r));await store.close();await rm(dir,{recursive:true,force:true});}
});
