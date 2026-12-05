// Run against an isolated Compose stack: no production data or external services.
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const url=process.env.SMOKE_URL??'http://127.0.0.1:18080';
const token=process.env.ANALYTICS_ADMIN_TOKEN;
const pause=ms=>new Promise(r=>setTimeout(r,ms));
async function post(route,input){return fetch(url+route,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(input),signal:AbortSignal.timeout(30000)});}
async function poll(route,id){
 const deadline=Date.now()+30000;
 while(Date.now()<deadline){
  const response=await fetch(url+route+'/'+id);assert.equal(response.status,200);
  const progress=(await response.json()).data;
  if(progress.state==='completed'){assert.ok(progress.result);return progress.result;}
  assert.notEqual(progress.state,'failed',progress.error);assert.notEqual(progress.state,'cancelled');
  await pause(500);
 }throw Error('Worker did not complete within smoke-test deadline');
}
(async()=>{
 assert.ok(token?.length>=32,'Set an isolated test-only ANALYTICS_ADMIN_TOKEN');
 for(const route of ['/','/analytics']){const r=await fetch(url+route);assert.equal(r.status,200);assert.match(await r.text(),/<html/i);}
 assert.equal((await fetch(url+'/assets/does-not-exist.js')).status,404);
 assert.equal((await fetch(url+'/health')).status,200);
 assert.equal((await fetch(url+'/telemetry/summary')).status,401);
 const session='b'.repeat(32);
 assert.equal((await post('/telemetry/events',[{name:'session_started',session},{name:'view_opened',session,detail:'solver'}])).status,204);
 const input=structuredClone(require('../shared/simultaneous-coverage-scenarios.json').scenarios[0].request);
 let response=await post('/solve/jobs',input);assert.equal(response.status,202);
 const calculation=await poll('/solve/jobs',(await response.json()).data.id);
 assert.ok(calculation.assignments.length>0,'Real Linux native worker produced assignments');
 const exported=await post('/export/jobs',{document:{...input.document,assignments:calculation.assignments},format:'pdf'});
 assert.equal(exported.status,202);
 const pdf=await poll('/export/jobs',(await exported.json()).data.id);
 assert.equal(Buffer.from(pdf.contentBase64,'base64').subarray(0,5).toString(),'%PDF-');
 await pause(2000);
 const summary=async()=>{const r=await fetch(url+'/telemetry/summary',{headers:{Authorization:'Bearer '+token}});assert.equal(r.status,200);return r.json();};
 let data=await summary();assert.equal(data.sessions,1);assert.equal(data.droppedSinceRestart,0);
 assert.ok(data.operations.some(e=>e.label.startsWith('calculation_completed: solve:')));
 assert.ok(data.operations.some(e=>e.label==='export_completed: pdf'));
 execFileSync('docker',['compose','-f','compose.yaml','-f','deploy/compose-smoke.yaml','restart','api'],{stdio:'inherit'});
 let ready=false;for(let i=0;i<60;i++){try{data=await summary();ready=true;break;}catch{}await pause(500);}assert.ok(ready);
 assert.equal(data.sessions,1,'Journal survives container restart');
 console.log('Deployment smoke passed: SPA, private analytics, native solve/PDF workers and persistent journal.');
})().catch(error=>{console.error(error);process.exitCode=1;});
