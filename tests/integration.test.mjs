import {test} from 'node:test';import assert from 'node:assert/strict';import {once} from 'node:events';import {mkdtemp,rm,readFile} from 'node:fs/promises';import {tmpdir} from 'node:os';import {join} from 'node:path';import Stripe from 'stripe';import sharp from 'sharp';import {openStore} from '../src/store.mjs';import {createApp} from '../src/app.mjs';import {hash,passwordHash} from '../src/security.mjs';
const origin='https://community.example.test';
async function fixture(extraEnv={}){const dir=await mkdtemp(join(tmpdir(),'burhaniya-test-'));const store=await openStore({SQLITE_PATH:join(dir,'site.sqlite')});const sent=[];let checkoutParams;const sessions=new Map();const verifier=new Stripe('sk_test_for_offline_verification');const stripe={webhooks:verifier.webhooks,checkout:{sessions:{async create(params,options){checkoutParams={params,options};const id='cs_test_'+params.client_reference_id;const session={id,url:params.ui_mode==='custom'?null:'https://checkout.stripe.com/c/pay/'+id,...(params.ui_mode==='custom'?{client_secret:id+'_secret_offline'}:{}),client_reference_id:params.client_reference_id,currency:'gbp',amount_total:params.line_items[0].price_data.unit_amount,payment_status:'unpaid',status:'open'};sessions.set(id,session);return session;},async retrieve(id){return sessions.get(id);}}}};const env={FRONTEND_URL:origin,ALLOWED_ORIGINS:origin,MEDIA_DIR:join(dir,'uploads'),PUBLIC_API_URL:'http://localhost/api',STRIPE_WEBHOOK_SECRET:'whsec_offline_test_secret',ENABLE_MONTHLY:'true',...extraEnv};const {app,drain}=await createApp({store,env,stripe,mail:{configured:true,async send(...args){sent.push(args);}}});const server=app.listen(0);await once(server,'listening');const base='http://127.0.0.1:'+server.address().port;const admin='admin@example.test';await store.put('users',hash(admin),{id:hash(admin),email:admin,passwordHash:await passwordHash('A secure offline test password!'),generation:1});let cookie='',csrf='';
 async function request(path,{method='GET',body,auth=false,headers={}}={}){const res=await fetch(base+'/api'+path,{method,headers:{Origin:origin,...(body!==undefined?{'Content-Type':'application/json'}:{}),...(auth?{Cookie:cookie,'X-CSRF-Token':csrf}:{}),...headers},body:body===undefined?undefined:typeof body==='string'?body:JSON.stringify(body)});const data=await res.json();return {res,data};}
 async function login(){const r=await request('/admin/login',{method:'POST',body:{email:admin,password:'A secure offline test password!'}});assert.equal(r.res.status,200);cookie=r.res.headers.get('set-cookie').split(';')[0];csrf=r.data.csrf;return r;}
 return {dir,store,request,login,sent,sessions,stripe,verifier,env,drain,base,get cookie(){return cookie;},get csrf(){return csrf;},get checkoutParams(){return checkoutParams;},async close(){server.closeAllConnections();await new Promise(r=>server.close(r));await store.close();await rm(dir,{recursive:true,force:true});}};}
test('admin authentication, CSRF, draft isolation, revision conflicts and publishing',async()=>{const f=await fixture();try{assert.equal((await f.request('/admin/content')).res.status,401);await f.login();const draft=(await f.request('/admin/content',{auth:true})).data;draft.content.home.title='A backend-managed welcome';const noCsrf=await f.request('/admin/content',{method:'PUT',body:draft,headers:{Cookie:f.cookie}});assert.equal(noCsrf.res.status,403);const saved=await f.request('/admin/content',{method:'PUT',auth:true,body:draft});assert.equal(saved.res.status,200);assert.notEqual((await f.request('/site-content')).data.home.title,draft.content.home.title);assert.equal((await f.request('/admin/content',{method:'PUT',auth:true,body:draft})).res.status,409);assert.equal((await f.request('/admin/content/publish',{method:'POST',auth:true,body:{revision:saved.data.revision}})).res.status,200);assert.equal((await f.request('/site-content')).data.home.title,draft.content.home.title);assert.equal((await f.request('/admin/content',{method:'PUT',auth:true,body:saved.data,headers:{Origin:'https://attacker.test'}})).res.status,403);}finally{await f.close();}});
test('enquiries are durable, idempotent and visible in the authenticated inbox',async()=>{const f=await fixture();try{const body={submissionId:'unique-contact-submission',name:'Website test',email:'visitor@example.test',topic:'First visit',message:'Please tell me about the next gathering.',consent:true,website:''};assert.equal((await f.request('/contact',{method:'POST',body})).res.status,200);assert.equal((await f.request('/contact',{method:'POST',body})).res.status,200);assert.equal((await f.store.list('enquiries')).length,1);await f.drain();assert((await f.store.list('outbox')).some(m=>m.status==='sent'));await f.login();const records=await f.request('/admin/records/enquiries',{auth:true});assert.equal(records.data.total,1);const id=records.data.items[0].id;assert.equal((await f.request('/admin/records/enquiries/'+id,{method:'PATCH',auth:true,body:{status:'closed'}})).data.status,'closed');assert.equal((await f.request('/contact',{method:'POST',body:{...body,submissionId:'invalid-consent',consent:false}})).res.status,400);}finally{await f.close();}});
test('only real published events accept interest; drafts remain private',async()=>{const f=await fixture();try{const body={submissionId:'event-interest-one',name:'Visitor',email:'visitor@example.test',topic:'Event registration',message:'I would like to ask about attending.',consent:true,website:''};assert.equal((await f.request('/events/community-gathering/interest',{method:'POST',body})).res.status,400);await f.login();const d=(await f.request('/admin/content',{auth:true})).data;d.content.gatherings[0].sample=false;d.content.gatherings[0].date='2027-12-01';const saved=(await f.request('/admin/content',{method:'PUT',auth:true,body:d})).data;await f.request('/admin/content/publish',{method:'POST',auth:true,body:{revision:saved.revision}});assert.equal((await f.request('/events/community-gathering/interest',{method:'POST',body})).res.status,200);assert.equal((await f.store.list('registrations'))[0].eventSlug,'community-gathering');}finally{await f.close();}});
test('Stripe uses exact pence and recurring mode; forged and repeated webhooks cannot fake a donation',async()=>{const f=await fixture();try{const body={amountPence:7317,currency:'gbp',frequency:'monthly',submissionId:'monthly-idempotent-donation'};assert.equal((await f.request('/donations/checkout',{method:'POST',body:{...body,amountPence:1.2}})).res.status,400);const checkout=await f.request('/donations/checkout',{method:'POST',body});assert.equal(checkout.res.status,200);assert.equal(f.checkoutParams.params.mode,'subscription');assert.equal(f.checkoutParams.params.line_items[0].price_data.unit_amount,7317);assert.equal(f.checkoutParams.params.line_items[0].price_data.recurring.interval,'month');const session=[...f.sessions.values()][0];assert.equal((await f.request('/donations/status?session_id='+session.id)).data.status,'pending');assert.equal((await f.store.list('donations'))[0].status,'pending');const event={id:'evt_verified_payment',type:'checkout.session.completed',data:{object:{...session,payment_status:'paid',status:'complete'}}};const payload=JSON.stringify(event);assert.equal((await f.request('/stripe/webhook',{method:'POST',body:payload,headers:{'stripe-signature':'invalid'}})).res.status,400);const signature=f.verifier.webhooks.generateTestHeaderString({payload,secret:f.env.STRIPE_WEBHOOK_SECRET});assert.equal((await f.request('/stripe/webhook',{method:'POST',body:payload,headers:{'stripe-signature':signature}})).res.status,200);assert.equal((await f.request('/stripe/webhook',{method:'POST',body:payload,headers:{'stripe-signature':signature}})).res.status,200);assert.equal((await f.store.list('donations'))[0].status,'paid');assert.equal((await f.store.list('webhooks')).length,1);}finally{await f.close();}});
test('password reset is single-use and revokes the existing session',async()=>{const f=await fixture();try{await f.login();await f.request('/admin/password/forgot',{method:'POST',body:{email:'admin@example.test'}});await f.drain();const record=(await f.store.list('outbox')).find(m=>m.subject.includes('Reset'));assert(record);const url=new URL(record.body.match(/https:\/\/\S+/)[0]);const body={account:url.searchParams.get('account'),token:url.searchParams.get('token'),password:'A different secure password 123!'};assert.equal((await f.request('/admin/password/reset',{method:'POST',body})).res.status,200);assert.equal((await f.request('/admin/password/reset',{method:'POST',body})).res.status,400);assert.equal((await f.request('/admin/me',{auth:true})).res.status,401);}finally{await f.close();}});
test('images are decoded, converted and served; executable content is rejected',async()=>{const f=await fixture();try{await f.login();const image=await sharp({create:{width:20,height:20,channels:3,background:'#889977'}}).png().toBuffer();const form=new FormData();form.append('image',new Blob([image],{type:'image/png'}),'community.png');const res=await fetch(f.base+'/api/admin/media',{method:'POST',headers:{Origin:origin,Cookie:f.cookie,'X-CSRF-Token':f.csrf},body:form});assert.equal(res.status,200);const data=await res.json();assert(data.url.endsWith('.webp'));const stored=Buffer.from((await f.store.get('media',data.url.split('/').at(-1))).base64,'base64');assert.equal((await sharp(stored).metadata()).format,'webp');const bad=new FormData();bad.append('image',new Blob(['<script>alert(1)</script>'],{type:'image/svg+xml'}),'bad.svg');assert.equal((await fetch(f.base+'/api/admin/media',{method:'POST',headers:{Origin:origin,Cookie:f.cookie,'X-CSRF-Token':f.csrf},body:bad})).status,400);}finally{await f.close();}});
test('SQLite data survives reopening',async()=>{const dir=await mkdtemp(join(tmpdir(),'burhaniya-persist-')),env={SQLITE_PATH:join(dir,'site.sqlite')};let db=await openStore(env);await db.put('test','record',{title:'Persistent content'},0);await db.close();db=await openStore(env);assert.equal((await db.get('test','record')).title,'Persistent content');await db.close();await rm(dir,{recursive:true});});

test('newsletter confirmation and unsubscribe tokens update consent state',async()=>{const f=await fixture();try{const r=await f.request('/newsletter/subscribe',{method:'POST',body:{email:'updates@example.test',consent:true,website:''}});assert.equal(r.res.status,200);const outbox=(await f.store.list('outbox')).find(m=>m.subject.includes('Confirm'));const urls=outbox.body.match(/https:\/\/[^\s]+/g).map(u=>new URL(u));const confirm=urls[0],unsubscribe=urls[1];assert.equal((await f.request('/newsletter/confirm',{method:'POST',body:{account:confirm.searchParams.get('account'),token:confirm.searchParams.get('token')}})).res.status,200);assert.equal((await f.store.list('subscribers'))[0].status,'active');assert.equal((await f.request('/newsletter/unsubscribe',{method:'POST',body:{account:unsubscribe.searchParams.get('account'),token:unsubscribe.searchParams.get('token')}})).res.status,200);assert.equal((await f.store.list('subscribers'))[0].status,'unsubscribed');}finally{await f.close();}});
test('gallery albums and website wording publish together, invalid media IDs are rejected',async()=>{const f=await fixture();try{await f.login();const d=(await f.request('/admin/content',{auth:true})).data;d.content.galleries.push({id:'test-album',slug:'our-new-album',title:'A real community album',description:'An approved album description.',mediaIds:[d.content.media[0].id]});const key=Object.keys(d.content.copy)[0];d.content.copy[key]='Updated through the backend';const saved=await f.request('/admin/content',{method:'PUT',body:d,auth:true});assert.equal(saved.res.status,200);assert.equal((await f.request('/site-content')).data.galleries.some(a=>a.id==='test-album'),false);await f.request('/admin/content/publish',{method:'POST',auth:true,body:{revision:saved.data.revision}});const published=(await f.request('/site-content')).data;assert.equal(published.copy[key],'Updated through the backend');assert(published.galleries.some(a=>a.id==='test-album'));saved.data.content.galleries[0].mediaIds=['does-not-exist'];assert.equal((await f.request('/admin/content',{method:'PUT',auth:true,body:saved.data})).res.status,400);}finally{await f.close();}});

test('importing an image shared across pages preserves one replaceable media URL',async()=>{const f=await fixture();try{await f.login();const d=(await f.request('/admin/content',{auth:true})).data;const image=await sharp({create:{width:16,height:16,channels:3,background:'#aabbcc'}}).png().toBuffer();const url='data:image/png;base64,'+image.toString('base64');d.content.home.heroImage=url;d.content.home.welcomeImage=url;d.content.media.push({id:'shared-import',url,alt:'Approved community photograph',credit:'Client supplied'});const saved=await f.request('/admin/content',{method:'PUT',auth:true,body:d});assert.equal(saved.res.status,200);assert.equal(saved.data.content.home.heroImage,saved.data.content.home.welcomeImage);assert.equal(saved.data.content.media.find(m=>m.id==='shared-import').url,saved.data.content.home.heroImage);}finally{await f.close();}});

test('standalone backend returns API status without needing frontend build files',async()=>{const f=await fixture();try{const root=await fetch(f.base);assert.equal(root.status,200);assert.equal((await root.json()).service,'TARIQA BURHANIYA DISUQIYA SHADHULIYA backend');const admin=await fetch(f.base+'/admin');assert.equal(admin.status,404);assert.equal((await admin.json()).message,'Route not found.');}finally{await f.close();}});
test('Hostinger queue-only mode saves email jobs until the finite worker runs',async()=>{const f=await fixture({QUEUE_EMAIL_ONLY:'true'});try{await f.request('/contact',{method:'POST',body:{submissionId:'queued-notification-check',name:'Queued visitor',email:'visitor@example.test',topic:'First visit',message:'Please let me know about the next gathering.',consent:true,website:''}});assert.equal(f.sent.length,0);assert((await f.store.list('outbox')).every(m=>m.status==='pending'));await f.drain();assert.equal(f.sent.length,2);assert((await f.store.list('outbox')).every(m=>m.status==='sent'));}finally{await f.close();}});

test('uploaded images can be embedded by the separate frontend while API resource policy remains restricted',async()=>{
 const f=await fixture();
 try{
  await f.login();
  const pixels=await sharp({create:{width:32,height:24,channels:3,background:'#35694a'}}).png().toBuffer();
  const body=new FormData();body.append('image',new Blob([pixels],{type:'image/png'}),'community.png');
  const uploaded=await fetch(f.base+'/api/admin/media',{method:'POST',headers:{Origin:origin,Cookie:f.cookie,'X-CSRF-Token':f.csrf},body});
  assert.equal(uploaded.status,200);const {url}=await uploaded.json();
  const image=await fetch(f.base+new URL(url,f.base).pathname,{headers:{Origin:origin}});
  assert.equal(image.status,200);
  assert.equal(image.headers.get('Cross-Origin-Resource-Policy'),'cross-origin');
  assert.match(image.headers.get('Content-Type'),/^image\/webp/);
  assert.equal(image.headers.get('X-Content-Type-Options'),'nosniff');
  assert.match(image.headers.get('Cache-Control'),/immutable/);
  const health=await fetch(f.base+'/api/health');
  assert.equal(health.headers.get('Cross-Origin-Resource-Policy'),'same-origin');
  assert.equal((await f.request('/admin/content')).res.status,401);
 }finally{await f.close();}
});

async function uploadPhoto(f){const form=new FormData();form.append('image',new Blob([await sharp({create:{width:90,height:60,channels:3,background:'#315f49'}}).png().toBuffer()],{type:'image/png'}),'actual-photo.png');const r=await fetch(f.base+'/api/admin/media',{method:'POST',headers:{Origin:origin,Cookie:f.cookie,'X-CSRF-Token':f.csrf},body:form});assert.equal(r.status,200);return r.json();}
test('verified replacement publishes image placements immediately and leaves unrelated draft text unpublished',async()=>{
 const f=await fixture({PUBLIC_API_URL:'http://wrong-old-host:9999/api'});try{
  await f.login();const before=(await f.request('/site-content')).data,old=(await f.request('/admin/content',{auth:true})).data;
  const selected=old.content.media.find(m=>m.url===old.content.home.heroImage);
  old.content.home.title='Private draft title';
  // Repair a draft already changed to an inaccessible image while the live image differs.
  const broken='/api/media/'+'a'.repeat(64)+'.webp';old.content.media.find(m=>m.id===selected.id).url=broken;old.content.home.heroImage=broken;
  const asset=await uploadPhoto(f);assert.match(asset.url,/^\/api\/media\/[a-f0-9]{64}\.webp$/);assert(!asset.url.includes('wrong-old-host'));
  const bytes=await fetch(f.base+asset.url,{headers:{Origin:origin}});assert.equal(bytes.status,200);assert.equal(bytes.headers.get('Cross-Origin-Resource-Policy'),'cross-origin');
  const result=await f.request('/admin/media/commit',{method:'POST',auth:true,body:{operation:'replace',replaceId:selected.id,url:asset.url,alt:'Our actual community',credit:'Approved',content:old.content,revision:old.revision}});
  assert.equal(result.res.status,200,JSON.stringify(result.data));assert.equal(result.data.live,true);assert(result.data.placements>=10);
  const live=(await f.request('/site-content')).data;
  assert.equal(live.home.heroImage,asset.url);assert.equal(live.home.welcomeImage,asset.url);assert.equal(live.home.title,before.home.title);
  assert.equal((await f.request('/admin/content',{auth:true})).data.content.home.title,'Private draft title');
  assert.equal((await f.request('/site-revision')).data.revision,result.data.publishedRevision);
  const album=live.galleries[0];assert(live.media.find(m=>m.id===album.mediaIds[0]));
 }finally{await f.close();}
});
test('new upload and assigning a page photograph persist without publishing unrelated content',async()=>{
 const f=await fixture();try{
  await f.login();let d=(await f.request('/admin/content',{auth:true})).data;const original=(await f.request('/site-content')).data;
  const asset=await uploadPhoto(f);
  let r=await f.request('/admin/media/commit',{method:'POST',auth:true,body:{operation:'upload',url:asset.url,alt:'Actual photo',credit:'Client supplied',...d}});assert.equal(r.res.status,200,JSON.stringify(r.data));assert.equal(r.data.live,false);
  d={content:r.data.content,revision:r.data.revision};d.content.pages.community.body='Unpublished article copy';
  r=await f.request('/admin/media/commit',{method:'POST',auth:true,body:{operation:'assign',target:{section:'pages',id:'community',key:'image'},url:asset.url,...d}});assert.equal(r.res.status,200,JSON.stringify(r.data));
  let live=(await f.request('/site-content')).data;assert.equal(live.pages.community.image,asset.url);assert.equal(live.pages.community.body,original.pages.community.body);assert.equal(live.home.heroImage,original.home.heroImage);
  d={content:r.data.content,revision:r.data.revision};r=await f.request('/admin/media/commit',{method:'POST',auth:true,body:{operation:'gallery',albumId:d.content.galleries[0].id,ids:[asset.id],...d}});assert.equal(r.res.status,200,JSON.stringify(r.data));
  live=(await f.request('/site-content')).data;assert.deepEqual(live.galleries[0].mediaIds,[asset.id]);
 }finally{await f.close();}
});
test('a stale image operation changes neither published content nor the saved draft',async()=>{
 const f=await fixture();try{
  await f.login();const d=(await f.request('/admin/content',{auth:true})).data,asset=await uploadPhoto(f),before=(await f.request('/site-content')).data;
  const saved=await f.request('/admin/content',{method:'PUT',auth:true,body:{...d,content:{...d.content,home:{...d.content.home,title:'Newer saved draft'}}}});assert.equal(saved.res.status,200);
  const r=await f.request('/admin/media/commit',{method:'POST',auth:true,body:{operation:'replace',replaceId:d.content.media[0].id,url:asset.url,alt:'Actual',credit:'',...d}});assert.equal(r.res.status,409);
  assert.deepEqual((await f.request('/site-content')).data,before);assert.equal((await f.request('/admin/content',{auth:true})).data.content.home.title,'Newer saved draft');
  assert.equal((await f.request('/admin/media/commit',{method:'POST',body:{...d}})).res.status,401);
 }finally{await f.close();}
});
test('database-backed images survive reopening and do not depend on the uploads folder',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'image-db-persist-')),env={SQLITE_PATH:join(dir,'site.sqlite')};
 let store=await openStore(env);const id='b'.repeat(64)+'.webp',pixels=await sharp({create:{width:12,height:10,channels:3,background:'#355544'}}).webp().toBuffer();
 await store.put('media',id,{id,base64:pixels.toString('base64'),mime:'image/webp'},0);await store.close();store=await openStore(env);
 assert(Buffer.from((await store.get('media',id)).base64,'base64').equals(pixels));await store.close();await rm(dir,{recursive:true});
});
test('batch revision conflict rolls back all draft and live writes',async()=>{
 const store=await openStore({SQLITE_PATH:':memory:'});try{
  await store.put('content','draft',{title:'Draft'},0);await store.put('content','published',{title:'Live'},0);
  await assert.rejects(store.batch([{bucket:'content',id:'draft',data:{title:'Changed'},expected:1},{bucket:'content',id:'published',data:{title:'Changed live'},expected:999}]),/changed/);
  assert.equal((await store.get('content','draft')).title,'Draft');assert.equal((await store.get('content','published')).title,'Live');
 }finally{await store.close();}
});
test('legacy disk uploads remain readable and are imported into database storage',async()=>{
 const f=await fixture();try{
  const {writeFile}=await import('node:fs/promises');const id='c'.repeat(64)+'.webp',bytes=await sharp({create:{width:16,height:16,channels:3,background:'#556677'}}).webp().toBuffer();await writeFile(join(f.dir,'uploads',id),bytes);
  assert.equal((await fetch(f.base+'/api/media/'+id)).status,200);assert(await f.store.get('media',id));await rm(join(f.dir,'uploads',id));assert.equal((await fetch(f.base+'/api/media/'+id)).status,200);
  assert.equal((await fetch(f.base+'/api/media/'+'d'.repeat(64)+'.webp')).status,404);
 }finally{await f.close();}
});

test('each additional slide accepts its own image without changing the hero, welcome section or other placements',async()=>{
 const f=await fixture();try{
  await f.login();const original=(await f.request('/site-content')).data;let d=(await f.request('/admin/content',{auth:true})).data;
  const assets=[];
  for(let i=0;i<d.content.home.slides.length;i++){
   const asset=await uploadPhoto(f);assets.push(asset.url);
   let r=await f.request('/admin/media/commit',{method:'POST',auth:true,body:{operation:'upload',url:asset.url,alt:'Individual slide photo '+i,credit:'Approved',...d}});assert.equal(r.res.status,200,JSON.stringify(r.data));d={content:r.data.content,revision:r.data.revision};
   d.content.home.slides[i].title='Unpublished slide wording';
   r=await f.request('/admin/media/commit',{method:'POST',auth:true,body:{operation:'assign',target:{section:'slides',id:d.content.home.slides[i].id,key:'image'},url:asset.url,...d}});assert.equal(r.res.status,200,JSON.stringify(r.data));assert.equal(r.data.placements,1);d={content:r.data.content,revision:r.data.revision};
   const live=(await f.request('/site-content')).data;
   assert.equal(live.home.heroImage,original.home.heroImage);assert.equal(live.home.welcomeImage,original.home.welcomeImage);assert.deepEqual(live.pages,original.pages);assert.deepEqual(live.stories,original.stories);assert.deepEqual(live.galleries,original.galleries);
   live.home.slides.forEach((slide,index)=>{assert.equal(slide.title,original.home.slides[index].title);assert.equal(slide.image,index<=i?assets[index]:original.home.slides[index].image);});
  }
 }finally{await f.close();}
});

const testDonor={firstName:'Test',lastName:'Donor',email:'donor@example.test',phone:'+447000000000',address:{country:'GB',line1:'1 Example Road',line2:'',city:'London',region:'',postcode:'W2 5ES'}};
const inlineEnv={STRIPE_SECRET_KEY:'sk_test_offline',STRIPE_PUBLISHABLE_KEY:'pk_test_offline123',ENABLE_GIFT_AID:'true'};
test('on-page Checkout sessions use custom UI and preserve donor/Gift Aid details without marking a payment paid',async()=>{
 const f=await fixture(inlineEnv);try{
  const input={amountPence:2500,currency:'gbp',frequency:'once',submissionId:'custom-donation-offline-001',paymentUI:'custom'};
  const caps=(await f.request('/capabilities')).data;assert.equal(caps.donationVersion,3);assert.equal(caps.paymentUI,'custom');assert.equal(caps.stripePublishableKey,inlineEnv.STRIPE_PUBLISHABLE_KEY);assert(!JSON.stringify(caps).includes(inlineEnv.STRIPE_SECRET_KEY));
  const r=await f.request('/donations/checkout',{method:'POST',body:input});assert.equal(r.res.status,200,JSON.stringify(r.data));assert(r.data.clientSecret.includes('_secret_'));assert.equal(r.data.url,undefined);assert.equal(r.res.headers.get('cache-control'),'no-store');
  const params=f.checkoutParams.params;assert.equal(params.ui_mode,'custom');assert.equal(params.mode,'payment');assert.equal(params.line_items[0].price_data.unit_amount,2500);assert.equal(params.submit_type,undefined);assert.equal(params.success_url,undefined);assert.equal(params.cancel_url,undefined);assert(params.return_url.endsWith('/donation/return?session_id={CHECKOUT_SESSION_ID}'));
  const details=await f.request('/donations/details',{method:'POST',body:{submissionId:input.submissionId,donor:testDonor,giftAid:true,giftAidVersion:'2026-11-v2'}});assert.equal(details.res.status,200,JSON.stringify(details.data));
  let saved=await f.store.get('donations',hash(input.submissionId));assert.equal(saved.status,'created');assert.equal(saved.donor.email,testDonor.email);assert.equal(saved.giftAid.donorName,'Test Donor');assert.equal(saved.giftAid.homeAddress.postcode,testDonor.address.postcode);assert(saved.giftAid.acceptedAt);assert(saved.giftAid.text.includes('pay the shortfall'));const acceptedAt=saved.giftAid.acceptedAt;
  await f.request('/donations/details',{method:'POST',body:{submissionId:input.submissionId,donor:testDonor,giftAid:true,giftAidVersion:'2026-11-v2'}});saved=await f.store.get('donations',hash(input.submissionId));assert.equal(saved.giftAid.acceptedAt,acceptedAt);
  assert.equal((await f.request('/admin/records/donations')).res.status,401);
  await f.store.put('donations',saved.id,{...saved,status:'paid'});assert.equal((await f.request('/donations/details',{method:'POST',body:{submissionId:input.submissionId,donor:{...testDonor,firstName:'Changed'},giftAid:false}})).res.status,409);
 }finally{await f.close();}
});
test('monthly on-page sessions use subscriptions and invalid donor declarations cannot be saved',async()=>{
 const f=await fixture(inlineEnv);try{
  const body={amountPence:500,currency:'gbp',frequency:'monthly',submissionId:'custom-monthly-offline-001',paymentUI:'custom'};
  assert.equal((await f.request('/donations/checkout',{method:'POST',body})).res.status,200);assert.equal(f.checkoutParams.params.mode,'subscription');assert.equal(f.checkoutParams.params.line_items[0].price_data.recurring.interval,'month');assert.equal(f.checkoutParams.params.submit_type,undefined);
  for(const donor of [{...testDonor,address:{...testDonor.address,postcode:''}},{...testDonor,address:{...testDonor.address,country:'ZZ'}},{...testDonor,email:'bad'}])assert.equal((await f.request('/donations/details',{method:'POST',body:{submissionId:body.submissionId,donor,giftAid:true,giftAidVersion:'2026-11-v2'}})).res.status,400);
  assert.equal((await f.request('/donations/details',{method:'POST',body:{submissionId:body.submissionId,donor:{...testDonor,address:{...testDonor.address,country:'IT'}},giftAid:true,giftAidVersion:'2026-11-v2'}})).res.status,200);assert.equal((await f.store.get('donations',hash(body.submissionId))).giftAid.nonUKDonor,true);
  assert.equal((await f.request('/donations/details',{method:'POST',body:{submissionId:body.submissionId,donor:testDonor,giftAid:true,giftAidVersion:'2026-11-v2'}})).res.status,200);assert((await f.store.get('donations',hash(body.submissionId))).giftAid.text.includes('this monthly instruction'));
 }finally{await f.close();}
});
test('on-page payments require a matching publishable key and Gift Aid stays opt-in',async()=>{
 const f=await fixture({STRIPE_SECRET_KEY:'sk_test_offline',STRIPE_PUBLISHABLE_KEY:'pk_live_wrongMode'});try{
  const caps=(await f.request('/capabilities')).data;assert.equal(caps.payments,false);assert.equal(caps.giftAid,false);assert.equal(caps.stripePublishableKey,'');
  assert.equal((await f.request('/donations/checkout',{method:'POST',body:{amountPence:1000,currency:'gbp',frequency:'once',submissionId:'misconfigured-on-page-001',paymentUI:'custom'}})).res.status,503);
 }finally{await f.close();}
 const g=await fixture({...inlineEnv,ENABLE_GIFT_AID:'false'});try{
  const input={amountPence:1000,currency:'gbp',frequency:'once',submissionId:'gift-aid-opt-in-offline',donor:testDonor,giftAid:true,giftAidVersion:'2026-11-v2'};assert.equal((await g.request('/donations/checkout',{method:'POST',body:input})).res.status,400);
  input.giftAid=false;assert.equal((await g.request('/donations/checkout',{method:'POST',body:input})).res.status,200);assert.equal((await g.store.get('donations',hash(input.submissionId))).giftAid,null);
 }finally{await g.close();}
});
test('donation banner and form photographs can be updated individually while homepage and slides stay intact',async()=>{
 const f=await fixture();try{
  await f.login();const before=(await f.request('/site-content')).data;let d=(await f.request('/admin/content',{auth:true})).data;
  const chosen=d.content.media[0].url;
  const r=await f.request('/admin/media/commit',{method:'POST',auth:true,body:{...d,operation:'assign',target:{section:'donation',key:'formImage'},url:chosen}});assert.equal(r.res.status,200,JSON.stringify(r.data));assert.equal(r.data.placements,1);
  const live=(await f.request('/site-content')).data;assert.equal(live.donation.formImage,chosen);assert.equal(live.donation.heroImage,before.donation.heroImage);assert.deepEqual(live.home,before.home);
 }finally{await f.close();}
});

test('payment contact alone is accepted, and opting out removes previously declared personal details',async()=>{
 const f=await fixture(inlineEnv);try{
  const body={amountPence:1000,currency:'gbp',frequency:'once',submissionId:'conditional-gift-aid-offline',paymentUI:'custom'};
  assert.equal((await f.request('/donations/checkout',{method:'POST',body})).res.status,200);
  const save=payload=>f.request('/donations/details',{method:'POST',body:{submissionId:body.submissionId,...payload}});
  assert.equal((await save({donor:{email:testDonor.email},giftAid:false})).res.status,200);
  let row=await f.store.get('donations',hash(body.submissionId));assert.deepEqual(row.donor,{email:testDonor.email});assert.equal(row.giftAid,null);assert.equal(row.name,'');
  assert.equal((await save({donor:{email:testDonor.email},giftAid:true,giftAidVersion:'2026-11-v2'})).res.status,400);
  assert.equal((await save({donor:testDonor,giftAid:true,giftAidVersion:'2026-11-v1'})).res.status,400);
  assert.equal((await save({donor:testDonor,giftAid:true,giftAidVersion:'2026-11-v2'})).res.status,200);
  row=await f.store.get('donations',hash(body.submissionId));assert.equal(row.giftAid.version,'2026-11-v2');assert.equal(row.giftAid.nonUKDonor,false);
  assert.equal((await save({donor:testDonor,giftAid:false})).res.status,200);
  row=await f.store.get('donations',hash(body.submissionId));assert.deepEqual(row.donor,{email:testDonor.email});assert.equal(row.giftAid,null);assert.equal(row.name,'');
 }finally{await f.close();}
});
