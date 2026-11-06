import {randomBytes,scrypt as scryptCb,timingSafeEqual,createHash} from 'node:crypto';
import {promisify} from 'node:util';
const scrypt=promisify(scryptCb);
export const token=()=>randomBytes(32).toString('hex');
export const hash=s=>createHash('sha256').update(s).digest('hex');
export async function passwordHash(password){if(typeof password!=='string'||password.length<12||password.length>200)throw Object.assign(Error('Use a password of 12–200 characters.'),{status:400});const salt=token();return salt+':'+Buffer.from(await scrypt(password,salt,64)).toString('hex');}
export async function verifyPassword(password,stored){if(typeof password!=='string'||password.length>200)return false;const [salt,key]=stored.split(':');const derived=Buffer.from(await scrypt(password,salt,64));const expected=Buffer.from(key,'hex');return expected.length===derived.length&&timingSafeEqual(derived,expected);}
export const email=s=>typeof s==='string'&&s.length<=254&&/^[^\s<>@,;]+@[^\s<>@,;]+\.[^\s<>@,;]+$/.test(s);
export const fail=(status,message)=>{throw Object.assign(Error(message),{status});};
export function text(value,min=1,max=5000){if(typeof value!=='string'||value.trim().length<min||value.length>max)fail(400,'Check the required text fields.');return value.trim();}
export function donationInput(body){if(!Number.isSafeInteger(body.amountPence)||body.amountPence<100||body.amountPence>1000000||body.currency!=='gbp'||!['once','monthly'].includes(body.frequency))fail(400,'Choose a valid GBP donation and frequency.');return {amountPence:body.amountPence,frequency:body.frequency,currency:'gbp',submissionId:text(body.submissionId,8,100)};}
