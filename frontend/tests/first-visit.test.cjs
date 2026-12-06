const {test}=require('node:test');
const assert=require('node:assert/strict');
const loader=require('./source-loader.cjs');

function memory() {
  const data=new Map();
  return {data,getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,value),removeItem:key=>data.delete(key)};
}

test('welcome dismissal survives a new session and never writes schedule or recovery data',()=>{
  const storage=memory();
  storage.setItem('escalaeasy-state','existing planning');
  storage.setItem('escalaeasy-recovery','existing backups');
  const guide=loader(storage)('lib/firstVisitGuide.ts');
  assert.equal(guide.shouldShowFirstVisitGuide(),true);
  guide.dismissFirstVisitGuide();
  assert.equal(guide.shouldShowFirstVisitGuide(),false);
  assert.equal(loader(storage)('lib/firstVisitGuide.ts').shouldShowFirstVisitGuide(),false);
  assert.equal(storage.getItem('escalaeasy-state'),'existing planning');
  assert.equal(storage.getItem('escalaeasy-recovery'),'existing backups');
});

test('clearing the planning does not show the welcome again',()=>{
  const storage=memory(),load=loader(storage),guide=load('lib/firstVisitGuide.ts');
  guide.dismissFirstVisitGuide();
  load('store/scheduleStore.ts').useScheduleStore.getState().clearAll();
  assert.equal(loader(storage)('lib/firstVisitGuide.ts').shouldShowFirstVisitGuide(),false);
});

test('blocked storage still allows welcoming and dismissing for the current tab',()=>{
  const storage={getItem(){throw Error('Access denied');},setItem(){throw Error('Access denied');}};
  const guide=loader(storage)('lib/firstVisitGuide.ts');
  assert.equal(guide.shouldShowFirstVisitGuide(),true);
  assert.doesNotThrow(()=>guide.dismissFirstVisitGuide());
  assert.equal(guide.shouldShowFirstVisitGuide(),false);
});

test('full storage does not prevent dismissal',()=>{
  const storage=memory();storage.setItem=()=>{throw Error('QuotaExceededError');};
  const guide=loader(storage)('lib/firstVisitGuide.ts');
  assert.equal(guide.shouldShowFirstVisitGuide(),true);
  assert.doesNotThrow(()=>guide.dismissFirstVisitGuide());
  assert.equal(guide.shouldShowFirstVisitGuide(),false);
});
