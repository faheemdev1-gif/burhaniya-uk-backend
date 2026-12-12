import {test} from 'node:test';import assert from 'node:assert/strict';import {donorDetails,declarationVersion} from '../src/donation-details.mjs';
const person={firstName:'Example',lastName:'Donor',email:'donor@example.test',address:{country:'GB',line1:'1 Example Road',postcode:'W2 5ES'}};
const make=(donor=person,extra={})=>donorDetails({donor,giftAid:true,giftAidVersion:declarationVersion,frequency:'once',...extra},'Example Charity',true);
test('home name/number and full UK postcode suffice without forcing town or phone',()=>{
 const result=make();assert.equal(result.donor.address.city,'');assert(!Object.hasOwn(result.donor,'phone'));assert.equal(result.giftAid.organisation,'Example Charity');assert.equal(result.giftAid.scope,'this donation');assert(result.giftAid.acceptedAt);assert(result.giftAid.text.includes('UK Income Tax and Capital Gains Tax'));
 for(const change of [{firstName:''},{lastName:''},{address:{...person.address,line1:''}},{address:{...person.address,postcode:''}}])assert.throws(()=>make({...person,...change}),{status:400});
});
test('explicit Gift Aid opt-in is required and hidden fields are discarded without it',()=>{
 assert.deepEqual(make(person,{giftAid:false}).donor,{email:person.email});assert.equal(make(person,{giftAid:false}).giftAid,null);
 assert.throws(()=>make(person,{giftAid:'yes'}),{status:400});assert.throws(()=>make(person,{giftAidVersion:'old'}),{status:400});assert.throws(()=>donorDetails({donor:person,giftAid:true,giftAidVersion:declarationVersion},'Charity',false),{status:400});
});
test('non-resident UK taxpayers can declare using full overseas addresses; Channel Islands and Isle of Man have no postcode',()=>{
 assert.throws(()=>make({...person,address:{...person.address,country:'IT'}}),{status:400});
 const overseas=make({...person,address:{country:'IT',line1:'1 Example Street',city:'Milan',postcode:'20100'}});assert.equal(overseas.giftAid.nonUKDonor,true);
 for(const country of ['GG','JE','IM']){const result=make({...person,address:{country,line1:'1 Example Street',city:'Example Town',postcode:'not stored'}});assert.equal(result.donor.address.postcode,'');assert.equal(result.giftAid.nonUKDonor,true);}
});

test('Gift Aid requires a complete UK postcode, normalises it and retains the charity reference',()=>{
 const result=donorDetails({donor:{...person,address:{...person.address,postcode:' w2  5es '}},giftAid:true,giftAidVersion:declarationVersion},'Example Charity',true,'1041647');
 assert.equal(result.donor.address.postcode,'W2 5ES');assert.equal(result.giftAid.charityNumber,'1041647');
 for(const postcode of ['W2','abc','12345'])assert.throws(()=>make({...person,address:{...person.address,postcode}}),/full UK postcode/);
 // Non-Gift-Aid donors must not be forced to provide an address at all.
 assert.deepEqual(make({...person,address:{postcode:'invalid'}},{giftAid:false}).donor,{email:person.email});
});
