/* Integration smoke test: exercise the real renderer and action handlers with a
   minimal DOM surface. Browser layout/painting is not covered by this test. */
(function(root){
  const nodes={}, events={}, winEvents={}, cache={};
  function element(id) {return nodes[id] ||= {innerHTML:'',textContent:'',open:false,addEventListener(){},querySelectorAll(){return []},showModal(){this.open=true;},close(){this.open=false;}};}
  root.window=root;
  root.document={body:{dataset:{editable:'true'}},getElementById:element,querySelectorAll(){return []},addEventListener(name,fn){events[name]=fn}};
  root.location={hash:'#discover',hostname:'localhost'};
  root.localStorage={getItem:k=>cache[k]??null,setItem:(k,v)=>cache[k]=v};
  root.addEventListener=(name,fn)=>winEvents[name]=fn;
  root.scrollTo=()=>{};
  root.setTimeout=()=>0;
  root.clearTimeout=()=>{};
  root.GAME_CHASE_CATALOG={schemaVersion:1,updatedAt:'2026-12-30',profile:{defaultWatched:['one','two'],defaultRatings:[{id:'r1',title:'Game One',gameId:'one',score:3},{id:'r4',title:'Played Game',gameId:'four',score:4.5,review:'A good game.'},{id:'r5',title:'Aardvark',gameId:'five',score:4.5}]},games:[
    {id:'one',title:'Game One',kind:'candidate',release:'released',year:2025,genres:['RPG'],pitch:'I recommend this for the story.'},
    {id:'two',title:'Game Two',kind:'candidate',release:'upcoming',releaseWindow:'TBA',genres:['RPG']},
    {id:'three',title:'Game Three',kind:'candidate',release:'released',year:2024,genres:['Action'],score:{value:85},pitch:'Example'},
    {id:'low',title:'Lower score',kind:'candidate',release:'released',genres:[],score:{value:84}},
    {id:'four',title:'Played Game',kind:'played',release:'released',hours:55,genres:['RPG']},
    {id:'five',title:'Aardvark',kind:'played',release:'released',genres:[]}
  ]};
  root.GAME_CHASE_CATALOG.profile.discover={heading:'My picks',paragraphs:[],order:['low','three'],minScore:85};
  root.appTest={
    click(action,id){events.click({target:{closest:()=>({dataset:{action,id}})}});},
    go(page){root.location.hash='#'+page;winEvents.hashchange();},
    html(){return element('content').innerHTML;},
    assert(ok,label){if(!ok)throw Error(label);}
  };
})(globalThis);
