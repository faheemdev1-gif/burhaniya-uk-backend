import nodemailer from 'nodemailer';
export function mailService(env){
 const transport=env.SMTP_HOST?nodemailer.createTransport({host:env.SMTP_HOST,port:Number(env.SMTP_PORT||587),secure:env.SMTP_PORT==='465',auth:{user:env.SMTP_USER,pass:env.SMTP_PASS}}):null;
 return {configured:Boolean(env.EMAIL_FROM&&(env.RESEND_API_KEY||transport)),async send(to,subject,text,replyTo){if(!this.configured)throw Error('Email delivery is not configured.');if(env.RESEND_API_KEY){const res=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:`Bearer ${env.RESEND_API_KEY}`,'Content-Type':'application/json'},body:JSON.stringify({from:env.EMAIL_FROM,to:[to],subject,text,reply_to:replyTo}),signal:AbortSignal.timeout(15000)});if(!res.ok)throw Error('Email provider rejected delivery.');}else await transport.sendMail({from:env.EMAIL_FROM,to,subject,text,replyTo});}};
}
