import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {randomBytes,createHash} from 'node:crypto';

test('TON webhook authentication and retries', {timeout:10000}, async t=>{
  const token=randomBytes(24).toString('hex');
  const proc=spawn(process.execPath,['bmton.mjs'],{env:{
    HOST:'127.0.0.1',PORT:'18341',BM_DB:':memory:',TON_WEBHOOK_TOKEN:token
  },stdio:['ignore','pipe','inherit']});
  t.after(()=>proc.kill());
  await once(proc.stdout,'data');
  const base='http://127.0.0.1:18341';
  const body=JSON.stringify({lt:123,tx_hash:'a'.repeat(64),account_id:'0:'+'1'.repeat(64)});
  const auth={Authorization:'Bearer '+token};
  const send=(data,headers)=>fetch(base+'/tonapi/bmton',{method:'POST',body:data,headers});
  assert.equal((await fetch(base+'/healthz')).status,200);
  assert.equal((await send(body,{})).status,401);
  assert.equal((await send('{',auth)).status,400);
  assert.equal((await send(body,{...auth,'Idempotency-Key':'wrong'})).status,400);
  const headers={...auth,'Idempotency-Key':createHash('sha256').update(body).digest('hex')};
  for(const expected of ['stored','duplicate']){
    const res=await send(body,headers);
    assert.equal(res.status,200);
    assert.equal((await res.json()).status,expected);
  }
});
