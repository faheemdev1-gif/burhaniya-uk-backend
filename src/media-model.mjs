export const mediaIdPattern=/^[a-f0-9]{64}\.webp$/;
export function uploadedId(value){if(typeof value!=='string')return null;try{return new URL(value,'https://placeholder.invalid').pathname.match(/^\/(?:api\/)?media\/([a-f0-9]{64}\.webp)$/)?.[1]||null;}catch{return null;}}
export function mediaPath(value){const id=uploadedId(value);return id?'/api/media/'+id:value;}
function sameImage(a,b,base){if(!a||!b)return false;if(mediaPath(a)===mediaPath(b))return true;try{const x=new URL(a,base),y=new URL(b,base);x.hash='';y.hash='';return x.href===y.href;}catch{return false;}}
function slots(c){return [['settings','logo'],['home','heroImage'],['home','welcomeImage'],...(c.donation?[['donation','heroImage'],['donation','formImage']]:[]),...(c.home.slides||[]).map((_,i)=>['home','slides',i,'image']),...Object.keys(c.pages).map(k=>['pages',k,'image']),...['programmes','gatherings','stories'].flatMap(k=>c[k].map((_,i)=>[k,i,'image']))];}
function at(c,path){return path.reduce((x,k)=>x[k],c);}
function set(c,path,value){let x=c;for(const k of path.slice(0,-1))x=x[k];x[path.at(-1)]=value;}
export function canonicalMedia(content){const c=structuredClone(content);c.donation??={heroImage:'/images/volunteers.webp',formImage:'/images/gathering.webp'};for(const path of slots(c))set(c,path,mediaPath(at(c,path)));c.media=c.media.map(m=>({...m,url:mediaPath(m.url)}));return c;}
export function replaceImage(content,selected,replacement,base){
 const c=structuredClone(content);let count=0;
 for(const path of slots(c))if(sameImage(at(c,path),selected.url,base)){set(c,path,replacement.url);count++;}
 const aliases=new Set();c.media=c.media.map(m=>{if(m.id===selected.id||sameImage(m.url,selected.url,base)){aliases.add(m.id);return {...m,...replacement,id:m.id};}return m;});
 for(const album of c.galleries||[])if(album.mediaIds.some(id=>aliases.has(id)))count++;
 if(!c.media.some(m=>m.id===selected.id))c.media.push({...replacement,id:selected.id});
 return {content:c,count};
}
export function assignImage(content,target,url){
 const c=structuredClone(content);let path;
 if(target?.section==='home'&&['heroImage','welcomeImage'].includes(target.key))path=['home',target.key];
 else if(target?.section==='donation'&&['heroImage','formImage'].includes(target.key)){c.donation??={heroImage:'/images/volunteers.webp',formImage:'/images/gathering.webp'};path=['donation',target.key];}
 else if(target?.section==='settings'&&target.key==='logo')path=['settings','logo'];
 else if(target?.section==='pages'&&Object.hasOwn(c.pages,target.id)&&target.key==='image')path=['pages',target.id,'image'];
 else if(target?.section==='slides'&&target.key==='image'){const i=c.home.slides?.findIndex(s=>s.id===target.id)??-1;if(i>=0)path=['home','slides',i,'image'];}
 else if(['programmes','gatherings','stories'].includes(target?.section)&&target.key==='image'){const i=c[target.section].findIndex(x=>x.id===target.id);if(i>=0)path=[target.section,i,'image'];}
 if(!path)return {content:c,count:0};set(c,path,url);return {content:c,count:1};
}
