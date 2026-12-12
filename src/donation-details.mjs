import {text,email,fail,hash} from './security.mjs';
const countries=new Set('AF AX AL DZ AS AD AO AI AQ AG AR AM AW AU AT AZ BS BH BD BB BY BE BZ BJ BM BT BO BQ BA BW BV BR IO BN BG BF BI CV KH CM CA KY CF TD CL CN CX CC CO KM CG CD CK CR CI HR CU CW CY CZ DK DJ DM DO EC EG SV GQ ER EE SZ ET FK FO FJ FI FR GF PF TF GA GM GE DE GH GI GR GL GD GP GU GT GG GN GW GY HT HM VA HN HK HU IS IN ID IR IQ IE IM IL IT JM JP JE JO KZ KE KI KP KR KW KG LA LV LB LS LR LY LI LT LU MO MG MW MY MV ML MT MH MQ MR MU YT MX FM MD MC MN ME MS MA MZ MM NA NR NP NL NC NZ NI NE NG NU NF MK MP NO OM PK PW PS PA PG PY PE PH PN PL PT PR QA RE RO RU RW BL SH KN LC MF PM VC WS SM ST SA SN RS SC SL SG SX SK SI SB SO ZA GS SS ES LK SD SR SJ SE CH SY TW TJ TZ TH TL TG TK TO TT TN TR TM TC TV UG UA AE GB US UM UY UZ VU VE VN VG VI WF EH YE ZM ZW'.split(' '));
export const declarationVersion='2026-11-v2';
export function declarationText(charity,frequency){return `I want ${charity} to claim Gift Aid on ${frequency==='monthly'?'this donation and future donations under this monthly instruction':'this donation'}. I am a UK taxpayer. I understand that if my UK Income Tax and Capital Gains Tax for the tax year do not cover all Gift Aid claimed on my donations, I must pay the shortfall. I will tell the charity if my name, home address or tax circumstances change.`;}
export function donorDetails(body,organisation,giftAidEnabled,charityNumber=''){
 if(body.giftAid!==undefined&&typeof body.giftAid!=='boolean')fail(400,'Choose whether to add Gift Aid.');
 if(body.donor===undefined){if(body.giftAid===true)fail(400,'A Gift Aid declaration needs your name and home address.');return {donor:null,giftAid:null,fingerprint:''};}
 const d=body.donor;if(!d||typeof d!=='object'||Array.isArray(d))fail(400,'Check your donor details.');
 if(!email(typeof d.email==='string'?d.email.trim():d.email))fail(400,'Enter a valid email address.');
 const address=d.address;
 let donor={email:d.email.trim().toLowerCase()};
 // Non-Gift-Aid donations store payment contact only, even when old clients send extra fields.
 if(!body.giftAid)return {donor,giftAid:null,fingerprint:hash(JSON.stringify({donor,giftAid:false}))};
 if(!giftAidEnabled)fail(400,'Gift Aid is not available for this donation.');
 if(body.giftAidVersion!==declarationVersion)fail(400,'Please refresh the donation page to read the current Gift Aid declaration.');
 if(!address||typeof address!=='object'||Array.isArray(address))fail(400,'Check your home address.');
 const country=text(address.country,2,2).toUpperCase();if(!countries.has(country))fail(400,'Choose a valid country.');
 const nonUKDonor=country!=='GB',noPostcode=['GG','JE','IM'].includes(country);
 donor={firstName:text(d.firstName,1,100),lastName:text(d.lastName,1,100),...donor,address:{country,line1:text(address.line1,1,200),line2:text(address.line2??'',0,200),city:text(address.city??'',nonUKDonor?1:0,100),region:text(address.region??'',0,100),postcode:noPostcode?'':text(address.postcode??'',country==='GB'?1:0,30)}};
 if(country==='GB'){
  const postcode=donor.address.postcode.toUpperCase().replace(/\s/g,'');
  if(!/^(?:GIR0AA|[A-Z]{1,2}[0-9][A-Z0-9]?[0-9][A-Z]{2})$/.test(postcode))fail(400,'Enter a full UK postcode, for example W2 5ES.');
  donor.address.postcode=postcode.slice(0,-3)+' '+postcode.slice(-3);
 }
 const declaration={version:declarationVersion,organisation,charityNumber,text:declarationText(organisation,body.frequency),scope:body.frequency==='monthly'?'this monthly instruction':'this donation',acceptedAt:new Date().toISOString(),donorName:donor.firstName+' '+donor.lastName,homeAddress:donor.address,nonUKDonor};
 return {donor,giftAid:declaration,fingerprint:hash(JSON.stringify({donor,giftAid:true}))};
}
