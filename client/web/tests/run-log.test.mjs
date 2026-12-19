// The browser-kept runtime log (run-log.js): structured events, kept a week, errors with what came before, export as JSONL.
import test from 'node:test';import assert from 'node:assert/strict';
import {createRunLog,memoryStore} from '../src3d/run-log.js';

const quiet={info(){},warn(){},error(){},debug(){}};
const DAY=864e5;

test('an event gets the required fields, and the callers\' JSON strings are kept as objects',async()=>{
  const store=memoryStore(),log=createRunLog({store,console:quiet,now:()=>Date.UTC(2026,11,16,12)});
  log.info(JSON.stringify({ts:'x',level:'info',component:'save',event:'save_loaded',session_id:'web',pid:0,version:1}));
  log.warn({component:'winter',event:'odd'});await log.flush();
  const [a,b]=(await store.all()).slice(-2);
  assert.equal(a.component,'save');assert.equal(a.event,'save_loaded');assert.equal(a.version,1);
  assert.notEqual(a.session_id,'web','a real session id');assert.equal(a.session_id,b.session_id);assert.equal(a.pid,0);
  assert.equal(b.level,'warn');assert.match(b.ts,/^2026-12-16T12:00:00\.000Z$/);
});

test('a week is kept: older events go when the log opens',async()=>{
  const store=memoryStore(),t=Date.UTC(2026,11,16);
  await store.add({ts:new Date(t-8*DAY).toISOString(),component:'old',event:'x'});
  await store.add({ts:new Date(t-2*DAY).toISOString(),component:'recent',event:'x'});
  const log=createRunLog({store,console:quiet,now:()=>t});await log.flush();
  const kept=(await store.all()).map(e=>e.component);
  assert.ok(!kept.includes('old'));assert.ok(kept.includes('recent'));
});

test('the page\'s start is logged, and an error carries the lines before it',async()=>{
  const store=memoryStore(),log=createRunLog({store,console:quiet,now:()=>Date.UTC(2026,11,16)});
  for(let i=0;i<30;i++)log.info({component:'test',event:`step_${i}`});
  log.error({component:'test',event:'boom',error_type:'TypeError',message:'x is undefined'});await log.flush();
  const all=await store.all(),boom=all.find(e=>e.event==='boom');
  assert.ok(all.some(e=>e.event==='process_start'),'start logged');
  assert.equal(boom.context_window.length,20);assert.equal(boom.context_window.at(-1).event,'step_29');
});

test('export is JSONL, one event a line, oldest first, and leaves out nothing secret-looking',async()=>{
  const store=memoryStore(),log=createRunLog({store,console:quiet,now:()=>Date.UTC(2026,11,16)});
  log.info({component:'a',event:'one',api_key:'abc123'});log.info({component:'b',event:'two'});await log.flush();
  const lines=(await log.exportText()).trim().split('\n').map(l=>JSON.parse(l));
  assert.ok(lines.length>=3);assert.ok(lines.findIndex(e=>e.event==='one')<lines.findIndex(e=>e.event==='two'));
  assert.equal(lines.find(e=>e.event==='one').api_key,'set','presence, never the value');
});
