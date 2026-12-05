const {test}=require('node:test'),assert=require('node:assert/strict');
const loader=require('./source-loader.cjs');
function setup(preference=null,fail=false){
 const data=new Map(preference?[['escalaeasy.analytics',preference]]:[]),sent=[];
 const localStorage={getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,value)};
 const load=loader(localStorage,{localStorage,testEnv:{DEV:false,VITE_ANALYTICS_ENABLED:'true'},
  fetch:(url,options)=>{sent.push([url,JSON.parse(options.body)]);return fail?Promise.reject(Error('offline')):Promise.resolve({ok:true});}});
 return {analytics:load('lib/analytics.ts'),sent};
}
test('telemetry stays silent until allowed and revocation discards pending events',()=>{
 const {analytics:a,sent}=setup();a.track('session_started');a.flushAnalytics();assert.equal(sent.length,0);
 a.setAnalyticsPreference(true);a.track('view_opened','solver');a.flushAnalytics();assert.equal(sent.length,1);
 assert.equal(sent[0][0],'/telemetry/events');assert.match(sent[0][1][0].session,/^[a-f0-9]{32}$/);
 a.track('pdf_started');a.setAnalyticsPreference(false);a.flushAnalytics();assert.equal(sent.length,1);
});
test('queue is bounded, repeated views deduplicated and errors never serialize messages',()=>{
 const {analytics:a,sent}=setup();a.setAnalyticsPreference(true);a.track('view_opened','solver');a.track('view_opened','solver');
 a.flushAnalytics();assert.equal(sent[0][1].filter(e=>e.name==='view_opened').length,1);
 for(let i=0;i<100;i++)a.track('pdf_started');a.flushAnalytics();assert.equal(sent[1][1].length,20);
 assert.doesNotMatch(a.errorDetail(new Error('Employee Alice private schedule')),/Alice|private/);
});
test('offline analytics does not reject product operations',async()=>{
 const {analytics:a}=setup(null,true);a.setAnalyticsPreference(true);assert.doesNotThrow(()=>a.flushAnalytics());
 await new Promise(resolve=>setImmediate(resolve));
});
