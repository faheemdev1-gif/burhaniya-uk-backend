import {test} from 'node:test';
import assert from 'node:assert/strict';
import seed from '../seed.json' with {type:'json'};
import {alignBranding,applyBrandingUpdate,organisationName} from '../src/brand-content.mjs';
import {openStore} from '../src/store.mjs';
function legacy(){const content=structuredClone(seed);content.settings.organisation='Al Burhaniya UK';content.home.eyebrow='A welcoming community in London';content.home.welcomeBody='We are a London-based community. Keep our own edited paragraph.';content.copy['components.london-united-kingdom.742f70']=' London, United Kingdom';delete content.copy['components.spirituality-community-connection'];content.home.heroImage='/api/media/client-owned.webp';return content;}
test('brand correction preserves custom content, public image references and real postal addresses',()=>{
 const content=legacy(),next=alignBranding(content);
 assert.equal(next.settings.organisation,organisationName);assert.equal(next.settings.address,content.settings.address);assert.equal(next.settings.email,content.settings.email);assert.equal(next.home.heroImage,content.home.heroImage);assert(next.home.welcomeBody.includes('Keep our own edited paragraph.'));assert(!next.home.welcomeBody.includes('London-based'));
 assert.equal(next.copy['components.spirituality-community-connection'],'Spirituality · Community · Connection');assert.deepEqual(next.media,content.media);assert.deepEqual(alignBranding(next),next);assert.equal(content.settings.organisation,'Al Burhaniya UK');
});
test('existing draft and published content are upgraded separately, backed up and only once',async()=>{
 const store=await openStore({SQLITE_PATH:':memory:'});try{
  const content=legacy(),draft=structuredClone(content);draft.home.title='Unpublished client title';
  await store.put('content','published',{content,publishedAt:'2026-12-01'});await store.put('content','draft',{content:draft});
  const donation={id:'paid-test',status:'paid',giftAid:{text:'The historic declaration stays exactly as accepted.'}};await store.put('donations',donation.id,donation);
  await applyBrandingUpdate(store);const published=await store.get('content','published'),savedDraft=await store.get('content','draft');
  assert.equal(published.content.settings.organisation,organisationName);assert.equal(savedDraft.content.home.title,'Unpublished client title');assert.equal(published.content.home.title,content.home.title);assert.equal(published.publishedAt,'2026-12-01');
  assert.deepEqual((await store.get('revisions','branding-2.4.1-published-1')).content,content);assert.deepEqual((await store.get('revisions','branding-2.4.1-draft-1')).content,draft);
  assert.equal((await store.get('donations',donation.id)).giftAid.text,donation.giftAid.text);
  await applyBrandingUpdate(store);assert.equal((await store.get('content','published'))._revision,published._revision);assert.equal((await store.list('revisions')).length,2);
 }finally{await store.close();}
});
test('a concurrent editor change survives the branding migration retry',async()=>{
 const store=await openStore({SQLITE_PATH:':memory:'});try{
  await store.put('content','published',{content:legacy()});let raced=false;
  await applyBrandingUpdate({...store,async batch(writes){if(!raced){raced=true;const row=await store.get('content','published');row.content.home.intro='Concurrent editor text';await store.put('content','published',row,row._revision);}return store.batch(writes);}});
  const published=await store.get('content','published');assert.equal(published.content.home.intro,'Concurrent editor text');assert.equal(published.content.settings.organisation,organisationName);assert.equal((await store.list('revisions')).length,1);
 }finally{await store.close();}
});
