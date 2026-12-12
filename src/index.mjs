import {openStore} from './store.mjs';import {createApp} from './app.mjs';
if(process.env.NODE_ENV==='production'&&!process.env.MONGODB_URI)throw Error('Set MONGODB_URI before production deployment. SQLite is available for local testing.');
const store=await openStore();const {app,drain}=await createApp({store});const port=Number(process.env.PORT||4000);const server=app.listen(port,'0.0.0.0',()=>console.log(`TARIQA BURHANIYA DISUQIYA SHADHULIYA backend listening on port ${port}`));
const interval=Number(process.env.OUTBOX_INTERVAL_MS||0);const timer=interval>0?setInterval(()=>void drain().catch(()=>{}),interval):null;timer?.unref();
async function stop(){if(timer)clearInterval(timer);server.close(async()=>{await store.close();process.exit(0);});}process.on('SIGTERM',stop);process.on('SIGINT',stop);
