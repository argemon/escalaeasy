// Real HTTP tests with an isolated journal. No hosting or third-party services.
const {test}=require('node:test'),assert=require('node:assert/strict');
const {spawn}=require('node:child_process'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),net=require('node:net');
const delay=ms=>new Promise(r=>setTimeout(r,ms));
test('private analytics authenticates, validates, persists and observes real calculations',async()=>{
 const directory=fs.mkdtempSync(path.join(os.tmpdir(),'escalaeasy-http-analytics-'));
 const listener=net.createServer();await new Promise(r=>listener.listen(0,'127.0.0.1',r));
 const port=listener.address().port;await new Promise(r=>listener.close(r));
 const url=`http://127.0.0.1:${port}`,token='test-only-'.repeat(6),auth={Authorization:`Bearer ${token}`};
 const assembly=path.resolve(__dirname,'EscalaEasy.Api/bin/Release/net10.0/EscalaEasy.Api.dll');
 let child;
 async function start(){
  child=spawn('dotnet',[assembly],{windowsHide:true,stdio:'ignore',env:{...process.env,ASPNETCORE_URLS:url,ASPNETCORE_ENVIRONMENT:'Production',Analytics__Enabled:'true',Analytics__AdminToken:token,Analytics__Directory:directory,Analytics__TrustCountryHeader:'true'}});
  let ready=false;for(let i=0;i<200;i++){try{ready=(await fetch(url+'/health')).ok;}catch{}if(ready)break;await delay(100);}assert.ok(ready,'API started');
 }
 async function stop(){const exit=new Promise(r=>child.once('exit',r));child.kill();await exit;}
 try{
  await start();
  assert.equal((await fetch(url+'/telemetry/summary')).status,401);
  assert.equal((await fetch(url+'/telemetry/summary',{headers:{Authorization:'Bearer wrong'}})).status,401);
  const post=entries=>fetch(url+'/telemetry/events',{method:'POST',headers:{'Content-Type':'application/json','X-Analytics-Country':'BR'},body:JSON.stringify(entries)});
  const session='a'.repeat(32);
  assert.equal((await post([{name:'client_error',session,detail:'Employee Alice private message'}])).status,400);
  assert.equal((await post(Array.from({length:21},()=>({name:'session_started',session})))).status,400);
  assert.equal((await post([{name:'session_started',session},{name:'view_opened',session,detail:'solver'},{name:'client_error',session,detail:'TypeError@app-123.js:1:2'}])).status,204);
  const fixture=structuredClone(require('../shared/simultaneous-coverage-scenarios.json').scenarios[0].request);
  const response=await fetch(url+'/analyze',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(fixture)});
  const result=await response.json();assert.equal(response.status,200,JSON.stringify(result));
  assert.equal((await fetch(url+'/not-a-route/PRIVATE-EMPLOYEE')).status,404);
  await delay(1500);
  let summary=await (await fetch(url+'/telemetry/summary?days=7',{headers:auth})).json();
  assert.equal(summary.sessions,1);assert.equal(summary.countries[0].label,'unknown');
  assert.ok(summary.operations.some(e=>e.label==='calculation_completed: analyze:'+(result.data.optimization?.status??'analyzed')),JSON.stringify(summary.operations));
  assert.ok(summary.errors.some(e=>e.label==='api_error: unmatched:404'&&e.count===1));
  assert.ok(summary.errors.some(e=>e.label==='client_error: TypeError@app-123.js:1:2'&&e.count===1));
  const journal=fs.readdirSync(directory).map(f=>fs.readFileSync(path.join(directory,f),'utf8')).join('');
  assert.doesNotMatch(journal,/Alice|private message|PRIVATE-EMPLOYEE|127\.0\.0\.1|assignments|Bearer/);
  await stop();await start();
  summary=await (await fetch(url+'/telemetry/summary',{headers:auth})).json();assert.equal(summary.sessions,1);
 }finally{if(child?.exitCode===null)await stop();fs.rmSync(directory,{recursive:true,force:true});}
});
