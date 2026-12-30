/* Integration smoke test: exercise the real renderer and action handlers with a
   minimal DOM surface. Browser layout/painting is not covered by this test. */
(function(root){
  const nodes={}, events={}, winEvents={}, cache={};
  function element(id) {return nodes[id] ||= {innerHTML:'',textContent:'',open:false,addEventListener(){},querySelectorAll(){return []},showModal(){this.open=true;},close(){this.open=false;}};}
  root.window=root;
  root.document={getElementById:element,querySelectorAll(){return []},addEventListener(name,fn){events[name]=fn}};
  root.location={hash:'#discover'};
  root.localStorage={getItem:k=>cache[k]??null,setItem:(k,v)=>cache[k]=v};
  root.addEventListener=(name,fn)=>winEvents[name]=fn;
  root.scrollTo=()=>{};
  root.setTimeout=()=>0;
  root.clearTimeout=()=>{};
  root.GAME_CHASE_CATALOG={schemaVersion:1,updatedAt:'2026-12-30',profile:{defaultWatched:['one','two']},games:[
    {id:'one',title:'Game One',kind:'candidate',release:'released',year:2025,genres:['RPG']},
    {id:'two',title:'Game Two',kind:'candidate',release:'upcoming',releaseWindow:'TBA',genres:['RPG']},
    {id:'three',title:'Game Three',kind:'candidate',release:'released',year:2024,genres:['Action'],featured:true,pitch:'Example'},
    {id:'four',title:'Played Game',kind:'played',release:'released',hours:55,genres:['RPG']}
  ]};
  root.appTest={
    click(action,id){events.click({target:{closest:()=>({dataset:{action,id}})}});},
    go(page){root.location.hash='#'+page;winEvents.hashchange();},
    html(){return element('content').innerHTML;},
    assert(ok,label){if(!ok)throw Error(label);}
  };
})(globalThis);
