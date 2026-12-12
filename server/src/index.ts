import express from 'express'; import mongoose from 'mongoose'; import cors from 'cors'; import helmet from 'helmet'; import cookieParser from 'cookie-parser'; import rateLimit from 'express-rate-limit'; import Busboy from 'busboy'; import { z } from 'zod'; import { connectDatabase } from './db.js'; import { env } from './config.js'; import { User, Document, Version, Chunk, Message, Conversation } from './models.js'; import { hashPassword, verifyPassword, setAuth, requireAuth, cookieOptions } from './auth.js'; import { processPdf } from './ingest.js'; import { answer, buildRetrievalQuery, embed, filterRelevantHistory, groqFallbackAvailable, localQuickReply, ProviderError, safeVersionIds, vectorSearch } from './rag.js';
class HttpError extends Error { constructor(public status:number,message:string){super(message)} }
const validId=/^[a-f0-9]{24}$/i;
const app = express(); app.param('id',(_req,res,next,id)=>validId.test(id)?next():res.status(400).json({error:'Invalid id'})); app.use(helmet()); app.use(cors({ origin: env.FRONTEND_URL, credentials: true })); app.use(express.json({ limit: '1mb' })); app.use(cookieParser()); app.use(rateLimit({ windowMs: 60_000, limit: 100, standardHeaders: true })); app.use('/api/auth',rateLimit({windowMs:15*60_000,limit:20,standardHeaders:true}));
function parsePdfUpload(req: express.Request): Promise<{buffer:Buffer;name:string;title?:string}> {
  return new Promise((resolve,reject)=>{
    if(!req.is('multipart/form-data'))return reject(new HttpError(415,'Expected multipart PDF upload'));
    let bb: ReturnType<typeof Busboy>;
    try {bb=Busboy({headers:req.headers,limits:{fileSize:env.MAX_UPLOAD_MB*1024*1024,files:1,fields:1,fieldSize:1024,parts:2}})}
    catch {return reject(new HttpError(400,'Malformed multipart request'))}
    const data:Buffer[]=[];let name='upload.pdf';let title:string|undefined;let received=false;let failed=false;
    const fail=(error:Error)=>{failed=true;reject(error)};
    bb.on('field',(key:string,value:string)=>{if(key==='title')title=value});
    bb.on('file',(_field:string,file:NodeJS.ReadableStream,info:{filename:string;mimeType:string})=>{received=true;name=info.filename||name;if(info.mimeType!=='application/pdf'){file.resume();return fail(new HttpError(415,'Only PDF uploads are accepted'))}file.on('data',(part:Buffer)=>data.push(part));file.on('limit',()=>fail(new HttpError(413,'File exceeds configured size limit')))});
    bb.on('filesLimit',()=>fail(new HttpError(400,'Only one PDF is allowed')));
    bb.on('partsLimit',()=>fail(new HttpError(400,'Too many multipart parts')));
    bb.on('finish',()=>{if(!failed){if(!received)return reject(new HttpError(400,'PDF file is required'));resolve({buffer:Buffer.concat(data),name,title})}});
    bb.on('error',()=>fail(new HttpError(400,'Malformed multipart request')));
    req.on('aborted',()=>fail(new HttpError(400,'Upload aborted')));
    req.pipe(bb);
  });
}
app.use((req,res,next)=>{if(['POST','PUT','PATCH','DELETE'].includes(req.method)&&req.path!=='/api/auth/login'&&req.path!=='/api/auth/register'&&((req.get('origin')&&req.get('origin')!==env.FRONTEND_URL)||(!req.get('origin')&&req.get('sec-fetch-site'))))return res.status(403).json({error:'Origin not allowed'});next()});
app.get('/health', (_req,res)=>res.json({ ok: true }));
app.get('/api/ai-config', requireAuth, (_req,res)=>res.json({ provider: env.AI_PROVIDER, fallbackAvailable: groqFallbackAvailable() }));
app.post('/api/auth/register', async (req,res,next)=>{ try { const input=z.object({ email:z.string().email(), password:z.string().min(10).max(128) }).parse(req.body); const exists=await User.exists({email:input.email}); if(exists)return res.status(409).json({error:'Account already exists'}); const user=await User.create({email:input.email,passwordHash:await hashPassword(input.password)}); setAuth(res,user.id); res.status(201).json({user:{id:user.id,email:user.email}}); } catch(e){next(e)} });
app.post('/api/auth/login', async (req,res,next)=>{ try { const input=z.object({email:z.string().email(),password:z.string()}).parse(req.body); const user=await User.findOne({email:input.email}); if(!user || !(await verifyPassword(input.password,String(user.passwordHash)))) return res.status(401).json({error:'Invalid email or password'}); setAuth(res,user.id); res.json({user:{id:user.id,email:user.email}}); } catch(e){next(e)} });
app.post('/api/auth/logout',(req,res)=>{res.clearCookie('vl_session',cookieOptions);res.status(204).end()});
app.get('/api/documents',requireAuth,async(req,res)=>res.json(await Document.find({userId:req.userId,status:{$ne:'deleted'}}).sort({updatedAt:-1}).lean()));
app.get('/api/documents/:id',requireAuth,async(req,res)=>{const doc=await Document.findOne({_id:req.params.id,userId:req.userId,status:{$ne:'deleted'}}).lean(); if(!doc)return res.status(404).json({error:'Document not found'}); res.json(doc)});
app.post('/api/documents',requireAuth,async(req,res,next)=>{try{const file=await parsePdfUpload(req);if(file.buffer.length<5||file.buffer.subarray(0,5).toString()!=='%PDF-')return res.status(400).json({error:'Invalid PDF signature'});const title=String(file.title||file.name).slice(0,180);const doc=await Document.create({userId:req.userId,title,status:'processing'});const version=await Version.create({documentId:doc.id,userId:req.userId,version:1,originalName:file.name,sha256:(await import('./rag.js')).sha256(file.buffer)});processPdf(doc.id,version.id,req.userId!,file.buffer).catch(()=>{});res.status(202).json({id:doc.id,status:'processing'});}catch(e){next(e)}});
app.post('/api/documents/:id/versions',requireAuth,async(req,res,next)=>{try{const file=await parsePdfUpload(req);if(file.buffer.length<5||file.buffer.subarray(0,5).toString()!=='%PDF-')return res.status(400).json({error:'Invalid PDF signature'});const doc=await Document.findOneAndUpdate({_id:req.params.id,userId:req.userId,status:{$in:['ready','failed']}},{$set:{status:'processing'}},{new:true});if(!doc)return res.status(409).json({error:'Document is unavailable or already processing'});const previous=await Version.findOne({documentId:doc._id,userId:req.userId}).sort({version:-1}).select('version');const version=await Version.create({documentId:doc.id,userId:req.userId,version:(previous?.version||0)+1,originalName:file.name,sha256:(await import('./rag.js')).sha256(file.buffer)});processPdf(doc.id,version.id,req.userId!,file.buffer).catch(()=>{});res.status(202).json({id:doc.id,version:version.version,status:'processing'});}catch(e){next(e)}});
app.delete('/api/documents/:id',requireAuth,async(req,res)=>{const doc=await Document.findOneAndUpdate({_id:req.params.id,userId:req.userId,status:{$ne:'deleted'}},{$set:{status:'deleted',activeVersionId:null}},{new:true});if(!doc)return res.status(404).json({error:'Document not found'});await Chunk.deleteMany({documentId:doc._id,userId:req.userId});await Version.updateMany({documentId:doc._id,userId:req.userId},{$set:{status:'retired'}});await Message.updateMany({userId:req.userId,'citations.documentId':doc._id},{$set:{citations:[],content:'This answer was invalidated because a cited document was deleted.'}});await Conversation.updateMany({userId:req.userId,documentIds:doc._id},{$pull:{documentIds:doc._id}});res.status(204).end()});
app.post('/api/chat',requireAuth,async(req,res,next)=>{try{
  const q=z.object({question:z.string().min(2).max(2000),conversationId:z.string().regex(validId).optional(),documentIds:z.array(z.string().regex(validId)).min(1).max(30).optional(),provider:z.enum(['gemini','groq']).optional(),allowFallback:z.boolean().optional(),truncateFrom:z.number().int().min(0).max(500).optional()}).parse(req.body);
  if(q.provider&&q.provider!==env.AI_PROVIDER&&!(q.provider==='groq'&&groqFallbackAvailable()))return res.status(400).json({error:'Requested AI provider is not enabled'});
  const conversation=q.conversationId?await Conversation.findOne({_id:q.conversationId,userId:req.userId}):null;
  if(q.conversationId&&!conversation)return res.status(404).json({error:'Conversation not found'});
  const requested=q.documentIds||conversation?.documentIds?.map(String)||[];
  if(!requested.length)return res.status(400).json({error:'Select at least one document'});
  const owned=await Document.find({_id:{$in:requested},userId:req.userId,status:{$in:['ready','processing']},activeVersionId:{$ne:null}}).select('_id');
  if(owned.length!==new Set(requested).size)return res.status(400).json({error:'Selected documents must have an active version and be owned by you'});
  const allMessages=conversation?await Message.find({conversationId:conversation._id,userId:req.userId}).sort({createdAt:1,_id:1}).lean():[];
  if(q.truncateFrom!==undefined&&q.truncateFrom>allMessages.length)return res.status(400).json({error:'Invalid message index for edit or regeneration'});
  const prior=q.truncateFrom!==undefined?allMessages.slice(0,q.truncateFrom):allMessages;
  const previous=filterRelevantHistory(prior.map(m=>({role:String(m.role),content:String(m.content)}))).slice(-6);
  const searchText=buildRetrievalQuery(q.question,previous);
  const ids=await safeVersionIds(req.userId!,requested);
  const quick=localQuickReply(q.question);
  let result: { answer: string; citations: Awaited<ReturnType<typeof vectorSearch>>; providerUsed: string; fallbackUsed: boolean };
  if(quick!==null){
    result={answer:quick,citations:[],providerUsed:'local',fallbackUsed:false};
  }else{
    const evidence=await vectorSearch(req.userId!,ids,await embed(searchText),8,q.question);
    result=await answer(q.question,evidence,previous,{provider:q.provider,allowFallback:q.allowFallback});
  }
  const current=await safeVersionIds(req.userId!,requested);
  if(ids.length!==current.length||ids.some(id=>!current.includes(id)))return res.status(409).json({error:'Documents changed while answering. Please retry.'});
  const deterministicTitle=quick!==null?'New conversation':q.question.trim().slice(0,80);
  const shouldSetTitle=!conversation||(quick===null&&(conversation.title==='New conversation'||q.truncateFrom===0));
  const effectiveTitle=shouldSetTitle?deterministicTitle:(conversation?.title||deterministicTitle);
  const dropIds=q.truncateFrom!==undefined?allMessages.slice(q.truncateFrom).map(m=>m._id):[];
  const session=await mongoose.startSession();let savedId='';
  try {await session.withTransaction(async()=>{
    const c=conversation||(await Conversation.create([{userId:req.userId,title:deterministicTitle,documentIds:requested}],{session}))[0];
    savedId=String(c._id);
    if(dropIds.length)await Message.deleteMany({_id:{$in:dropIds},userId:req.userId,conversationId:c._id},{session});
    if(conversation&&(q.documentIds||shouldSetTitle)){
      await Conversation.updateOne({_id:c._id,userId:req.userId},{$set:{...(q.documentIds?{documentIds:requested}:{}),...(shouldSetTitle?{title:effectiveTitle}:{})}},{session});
    }
    await Message.create([{userId:req.userId,conversationId:c._id,role:'user',content:q.question},{userId:req.userId,conversationId:c._id,role:'assistant',content:result.answer,citations:result.citations}],{session,ordered:true});
  })}finally{await session.endSession()}
  const after=await safeVersionIds(req.userId!,requested);
  if(ids.length!==after.length||ids.some(id=>!after.includes(id))){await Message.updateMany({userId:req.userId,conversationId:savedId,role:'assistant','citations.documentId':{$in:requested}},{$set:{content:'This answer was invalidated because a document changed.',citations:[]}});return res.status(409).json({error:'Documents changed while answering. Please retry.'})}
  res.json({...result,conversationId:savedId,title:effectiveTitle,documentIds:requested});
}catch(e){next(e)}});
app.get('/api/conversations',requireAuth,async(req,res)=>res.json(await Conversation.find({userId:req.userId}).sort({updatedAt:-1}).lean()));
app.patch('/api/conversations/:id',requireAuth,async(req,res,next)=>{try{const body=z.object({title:z.string().trim().min(1).max(80)}).parse(req.body);const c=await Conversation.findOneAndUpdate({_id:req.params.id,userId:req.userId},{$set:{title:body.title}},{new:true}).lean();if(!c)return res.status(404).json({error:'Conversation not found'});res.json(c)}catch(e){next(e)}});
app.get('/api/conversations/:id/messages',requireAuth,async(req,res)=>{if(!await Conversation.exists({_id:req.params.id,userId:req.userId}))return res.status(404).json({error:'Conversation not found'});res.json(await Message.find({conversationId:req.params.id,userId:req.userId}).sort({createdAt:1,_id:1}).lean())});
app.delete('/api/conversations/:id',requireAuth,async(req,res)=>{const c=await Conversation.findOneAndDelete({_id:req.params.id,userId:req.userId});if(!c)return res.status(404).json({error:'Conversation not found'});await Message.deleteMany({conversationId:c._id,userId:req.userId});res.status(204).end()});
app.use((err:unknown,_req:express.Request,res:express.Response,_next:express.NextFunction)=>{ if(err instanceof HttpError)return res.status(err.status).json({error:err.message}); if(err instanceof ProviderError)return res.status(err.status).json({error:err.message,...(err.fallbackAvailable?{fallbackAvailable:true}:{})}); if(err instanceof z.ZodError)return res.status(400).json({error:'Invalid request',issues:err.issues}); const detail=err as {name?:string;code?:number|string;status?:number};console.error('request failed',detail?.name||'unknown',detail?.status||detail?.code||''); if(detail?.status===429)return res.status(429).json({error:'AI provider quota reached. Please try again later.'}); res.status(500).json({error:'Internal server error'}); });
connectDatabase().then(()=>app.listen(env.PORT,()=>console.log(`API listening on ${env.PORT}`))).catch(()=>{ console.error('Database connection failed'); process.exit(1); });
export { app };
