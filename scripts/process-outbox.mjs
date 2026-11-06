import {openStore} from '../src/store.mjs';import {createApp} from '../src/app.mjs';
if(process.env.NODE_ENV==='production'&&!process.env.MONGODB_URI)throw Error('Set MONGODB_URI before running production email jobs.');
const store=await openStore();try{const {drain}=await createApp({store});await drain();console.log('Email outbox batch processed. Check the admin outbox for delivery status.');}finally{await store.close();}
