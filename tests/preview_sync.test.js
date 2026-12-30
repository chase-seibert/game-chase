const assert=require('node:assert/strict');
require('../site/state.js');
const nodes={}, events={}, windowEvents={}, storage={};
function element(id){return nodes[id] ||= {innerHTML:'',textContent:'',open:false,querySelectorAll(){return [];},addEventListener(){}};}
global.window=global;
global.document={body:{dataset:{editable:'true'}},visibilityState:'visible',getElementById:element,querySelectorAll:()=>[],addEventListener:(name,fn)=>events[name]=fn};
global.location={protocol:'http:',hostname:'localhost',hash:'#library',search:''};
global.localStorage={getItem:k=>storage[k]??null,setItem:(k,v)=>storage[k]=v};
global.addEventListener=(name,fn)=>windowEvents[name]=fn;
global.scrollTo=()=>{};
global.setTimeout=()=>0;
global.clearTimeout=()=>{};
let refresh;
global.setInterval=fn=>{refresh=fn;};
global.GAME_CHASE_CATALOG={schemaVersion:1,updatedAt:'2026-12-30',profile:{},games:[{id:'one',title:'Game One',kind:'played',release:'released'}]};
let snapshot={version:1,ratingScale:5,watched:[],upcoming:[],rank:[],dismissed:[],imported:[],custom:[],ratings:[{id:'r1',gameId:'one',title:'Game One',score:4,review:''}]};
let tag='"1"', gets=0, puts=0;
function response(status,body){return {ok:status===200,status,headers:{get:key=>key==='ETag'?tag:key==='content-type'?'application/json':null},json:async()=>JSON.parse(JSON.stringify(body))};}
global.fetch=async(path,options)=>{
  assert.equal(path,'/api/personal');
  if(options.method==='PUT'){
    puts++;
    if(options.headers['If-Match']!==tag)return response(409,{});
    snapshot=JSON.parse(options.body);tag='"'+(Number(tag.replace(/"/g,''))+1)+'"';return response(200,{saved:true});
  }
  gets++;return response(200,snapshot);
};
require('../site/app.js');
const settle=()=>new Promise(resolve=>setImmediate(resolve));
(async()=>{
  await settle();
  assert.equal(typeof refresh,'function');
  snapshot.ratings[0].review='A newly shared review';tag='"2"';
  element('dialog').open=true;const before=gets;await refresh();assert.equal(gets,before);
  element('dialog').open=false;await refresh();assert.match(element('content').innerHTML,/A newly shared review/);
  const click=n=>events.click({target:{closest:()=>({dataset:{action:'rating-score',id:'r1',value:String(n)}})}});
  click(4.5);await settle();assert.equal(puts,1);assert.equal(snapshot.ratings[0].score,4.5);
  tag='"9"';click(5);await settle();assert.equal(element('mode-label').textContent,'Save needs attention');
  const after=gets;await refresh();assert.equal(gets,after);
  console.log('Preview synchronization tests passed.');
})().catch(error=>{console.error(error);process.exitCode=1;});
