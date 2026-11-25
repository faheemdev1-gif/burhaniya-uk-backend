// Vercel entry point: one reusable MongoDB pool per warm function instance.
import express from 'express';
import {waitUntil} from '@vercel/functions';
import {openStore} from './src/store.mjs';
import {createApp} from './src/app.mjs';
const app=express();
let ready;
function initialise(){return ready??=(async()=>{const store=await openStore();try{return await createApp({store,background:waitUntil});}catch(error){await store.close();throw error;}})().catch(error=>{ready=undefined;throw error;});}
app.use(async(req,res,next)=>{try{const service=await initialise();service.app(req,res,next);}catch(error){console.error('Backend initialisation failed:',error.name,error.code||'configuration');res.status(503).json({message:'Backend is unavailable. Check database configuration and deployment logs.'});}});
export default app;
