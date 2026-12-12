export const organisationName='TARIQA BURHANIYA DISUQIYA SHADHULIYA';
const protectedFields=new Set(['id','slug','url','image','logo','heroImage','welcomeImage','formImage','mediaIds','link','email','phone','address','date','time','location']);
// Update the named legacy branding, not unrelated custom text, assets or contact details.
export function alignBranding(content){
 function visit(value,key=''){
  if(protectedFields.has(key))return structuredClone(value);
  if(typeof value==='string')return value
   .replace(/\b(?:Al[ -]Burhaniya[ -](?:UK|London)|Burhaniya[ -]UK)\b/gi,organisationName)
   .replace(/\bLondon-based (community|charity)\b/gi,'$1')
   .replace(/\bA London community\b/gi,'A community')
   .replace(/A welcoming community in London/gi,'A welcoming spiritual community')
   .replace(/^\s*London, United Kingdom\s*$/i,'Spirituality · Community · Connection');
  if(Array.isArray(value))return value.map(item=>visit(item));
  if(value&&typeof value==='object'){
   const next=Object.fromEntries(Object.entries(value).map(([field,item])=>[field,visit(item,field)]));
   if(next.sample===true&&next.location==='London · venue to be confirmed')next.location='Venue to be confirmed';
   return next;
  }
  return value;
 }
 const next=visit(content);
 const oldKey='components.london-united-kingdom.742f70',newKey='components.spirituality-community-connection';
 if(next?.copy&&Object.hasOwn(next.copy,oldKey)){
  if(!Object.hasOwn(next.copy,newKey))next.copy[newKey]=next.copy[oldKey];
  delete next.copy[oldKey];
 }
 return next;
}

export async function applyBrandingUpdate(store){
 for(let attempt=0;attempt<3;attempt++){
  const rows=await Promise.all(['published','draft'].map(async id=>({id,row:await store.get('content',id)})));
  const writes=[];
  for(const {id,row} of rows){
   if(!row)continue;
   const content=alignBranding(row.content);if(JSON.stringify(content)===JSON.stringify(row.content))continue;
   const backupId=`branding-2.4.1-${id}-${row._revision}`;
   writes.push({bucket:'revisions',id:backupId,expected:0,data:{content:row.content,publishedAt:row.publishedAt,reason:`Brand name correction (${id})`,createdAt:new Date().toISOString()}});
   writes.push({bucket:'content',id,expected:row._revision,data:{...row,content,updatedAt:new Date().toISOString()}});
  }
  if(!writes.length)return;
  try{await store.batch(writes);return;}catch(error){if(error.status!==409||attempt===2)throw error;}
 }
}
