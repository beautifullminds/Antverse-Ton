// BMverse TON mainnet inbox, webhook 174133. Node 24, no packages.
// Set TON_WEBHOOK_TOKEN via host secrets, then run node bmton.mjs.
// Deploy behind HTTPS. Mount a persistent private directory and set
// BM_DB to a file there. Use one instance. Health check GET /healthz.
// Route POST /tonapi/bmton unchanged, including Authorization.
// This stores deliveries only. Independently verify payments before crediting.
import {createServer} from 'node:http';
import {timingSafeEqual,createHash} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
process.umask(0o077);
const token=process.env.TON_WEBHOOK_TOKEN;
if(!token || token.length<16 || /\s/.test(token)) throw Error('Configure TON_WEBHOOK_TOKEN');
const expected=Buffer.from('Bearer '+token);
const db=new DatabaseSync(process.env.BM_DB || 'bmton.sqlite');
db.exec(`PRAGMA busy_timeout=3000;
CREATE TABLE IF NOT EXISTS events (
  digest TEXT PRIMARY KEY, received TEXT DEFAULT CURRENT_TIMESTAMP, payload TEXT NOT NULL
);`);
const save=db.prepare('INSERT INTO events(digest,payload) VALUES (?,?) ON CONFLICT(digest) DO NOTHING');
const server=createServer({requestTimeout:15000,headersTimeout:10000}, async(req,res)=>{
  const reply=(status,msg)=>res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'}).end(JSON.stringify({status:msg}));
  const path=req.url.split('?')[0];
  if(path==='/healthz' && req.method==='GET') return reply(200,'ready');
  if(path!=='/tonapi/bmton') return reply(404,'missing');
  if(req.method!=='POST') return reply(405,'POST required');
  const auth=Buffer.from(req.headers.authorization||'');
  if(auth.length!==expected.length || !timingSafeEqual(auth,expected)) return reply(401,'unauthorized');
  const limit=2*1024*1024;
  if(Number(req.headers['content-length'])>limit) return reply(413,'too large');
  let size=0, chunks=[];
  try {
    for await(const chunk of req){
      size+=chunk.length;
      if(size>limit) return reply(413,'too large');
      chunks.push(chunk);
    }
    if(!size) return reply(200,'ready');
    const raw=Buffer.concat(chunks);
    const digest=createHash('sha256').update(raw).digest('hex');
    const key=req.headers['idempotency-key'];
    if(key!==undefined && key.toLowerCase()!==digest) return reply(400,'bad digest');
    const body=new TextDecoder('utf-8',{fatal:true}).decode(raw);
    const value=JSON.parse(body);
    if(!value || typeof value!=='object') return reply(400,'invalid event');
    const result=save.run(digest,body);
    return reply(200,result.changes?'stored':'duplicate');
  } catch(err) {
    if(err instanceof SyntaxError || err.code==='ERR_ENCODING_INVALID_ENCODED_DATA') return reply(400,'invalid JSON');
    console.error('Delivery failed',err.code);
    return reply(503,'retry');
  }
});
server.listen(Number(process.env.PORT||8080),process.env.HOST||'0.0.0.0',()=>console.log('BMton ready'));
