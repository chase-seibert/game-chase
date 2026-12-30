/* Pure state helpers, shared by the UI and tests. */
(function (root) {
  'use strict';
  const unique = xs => [...new Set(xs)];
  const cleanImport=g=>({id:g.id,title:g.title,steamAppId:g.steamAppId,kind:'played',release:'released',hours:g.hours,playtimeLabel:typeof g.playtimeLabel==='string'?g.playtimeLabel:undefined,platform:'Steam',playedSource:'Steam GetOwnedGames (imported)',storeUrl:'https://store.steampowered.com/app/'+g.steamAppId+'/'});
  function normalize(raw = {}) {
    raw=raw||{};
    const ids = list => unique(Array.isArray(list) ? list.filter(x => typeof x === 'string' && x.length > 0) : []);
    const watched = ids(raw.watched);
    const upcoming=ids(raw.upcoming).filter(id=>!watched.includes(id));
    const ratingIds=new Set();
    const ratings=(Array.isArray(raw.ratings)?raw.ratings:[]).filter(r=>{
      if(!r||typeof r.id!=='string'||!r.id||typeof r.title!=='string'||!r.title.trim()||ratingIds.has(r.id))return false;
      ratingIds.add(r.id);return true;
    }).map(r=>{
      const value=typeof r.score==='number' ? r.score/(raw.ratingScale===5?1:2) : null;
      const score=value!==null&&value>=.5&&value<=5?Math.round(value*2)/2:null;
      return {id:r.id,title:r.title.trim().slice(0,120),category:r.category==='indie'?'indie':'games',score,
        ...(typeof r.gameId==='string'&&r.gameId?{gameId:r.gameId}:{}),
        review:typeof r.review==='string'?r.review.slice(0,20000):'',
        screenshots:(Array.isArray(r.screenshots)?r.screenshots:[]).filter(x=>typeof x==='string'&&/^assets\/reviews\/[a-f0-9]{64}\.(png|jpg|webp)$/.test(x)).slice(0,6)};
    });
    return {version:1, ratingScale:5, watched, upcoming, ratings, dismissed:ids(raw.dismissed).filter(id=>!watched.includes(id)&&!upcoming.includes(id)),
      rank:unique([...ids(raw.rank).filter(id=>watched.includes(id)), ...watched]),
      imported:Array.isArray(raw.imported)?raw.imported.filter(g=>g && typeof g.id==='string' && typeof g.title==='string' && g.kind==='played' && Number.isInteger(g.steamAppId) && g.id==='steam-'+g.steamAppId && Number.isFinite(g.hours) && g.hours>=0).map(cleanImport):[],
      custom:Array.isArray(raw.custom)?raw.custom.filter(g=>g&&typeof g.id==='string'&&g.id.startsWith('manual-')&&typeof g.title==='string'&&g.title.trim()).map(g=>({id:g.id,title:g.title.slice(0,120),kind:'candidate',release:g.release==='upcoming'?'upcoming':'released',year:null,genres:[],watchCategory:'Added manually',releaseWindow:g.release==='upcoming'?'TBA':undefined,storeUrl:typeof g.storeUrl==='string'?g.storeUrl:undefined,pitch:'Manually added to your watchlist.'})):[]};
  }
  function toggleWatch(state,id) {
    const s=normalize(state);
    if(s.watched.includes(id)) {s.watched=s.watched.filter(x=>x!==id);s.rank=s.rank.filter(x=>x!==id);}
    else {s.watched.push(id);s.rank.push(id);s.dismissed=s.dismissed.filter(x=>x!==id);}
    return s;
  }
  function toggleUpcoming(state,id){
    const s=normalize(state);
    if(s.upcoming.includes(id))s.upcoming=s.upcoming.filter(x=>x!==id);
    else {s.watched=s.watched.filter(x=>x!==id);s.rank=s.rank.filter(x=>x!==id);s.upcoming.push(id);s.dismissed=s.dismissed.filter(x=>x!==id);}
    return s;
  }
  function partitionUpcoming(state,games){
    const s=normalize(state), releases=new Map(games.map(g=>[g.id,g.release]));
    const move=s.watched.filter(id=>releases.get(id)==='upcoming');
    const released=s.upcoming.filter(id=>releases.get(id)==='released');
    s.watched=[...s.watched.filter(id=>!move.includes(id)),...released];
    s.rank=[...s.rank.filter(id=>!move.includes(id)),...released];
    s.upcoming=[...s.upcoming.filter(id=>!released.includes(id)),...move];
    return normalize(s);
  }
  function saveRating(state,rating){
    const s=normalize(state), i=s.ratings.findIndex(r=>r.id===rating.id);
    if(i<0)s.ratings.push(rating);else s.ratings[i]=rating;
    return normalize(s);
  }
  function prepareRatings(state,profile={}){
    const s=normalize(state), expansions=profile.ratingExpansions||{};
    const defaults=new Map((profile.defaultRatings||[]).map(r=>[r.id,r]));
    s.ratings=s.ratings.flatMap(r=>{
      const expansion=expansions[r.id];
      // Preserve personal content when a legacy rating is expanded. For a
      // grouped entry, keep its review and screenshots on the first game.
      if(expansion&&r.title===expansion.title)return expansion.items.map((item,index)=>({...(index===0?r:{}),...item,score:r.score}));
      const match=defaults.get(r.id);
      return [{...r,...(!r.gameId&&match?.title===r.title&&match.gameId?{gameId:match.gameId}:!r.gameId&&r.id.startsWith('game-')?{gameId:r.id.slice(5)}:{})}];
    });
    return normalize(s);
  }
  function dismiss(state,id) {
    const s=normalize(state);
    if(!s.watched.includes(id) && !s.dismissed.includes(id)) s.dismissed.push(id);
    return s;
  }
  function move(state,id,offset) {
    const s=normalize(state); const i=s.rank.indexOf(id), j=i+offset;
    if(i>=0 && j>=0 && j<s.rank.length) [s.rank[i],s.rank[j]]=[s.rank[j],s.rank[i]];
    return s;
  }
  function merge(catalog, imported) {
    const m=new Map(catalog.map(g=>[g.id,g]));
    imported.forEach(g=>m.set(g.id,{...m.get(g.id),...g,genres:m.get(g.id)?.genres||g.genres||[]}));
    return [...m.values()];
  }
  function steamImport(payload) {
    const rows=payload?.response?.games ?? payload?.games;
    if(!Array.isArray(rows)) throw Error('Choose a Steam GetOwnedGames JSON response with included app info.');
    if(rows.length===0) throw Error('No Steam games returned. Check game-details visibility and API access.');
    if(rows.some(g=>!g||!Number.isInteger(g.appid)||g.appid<=0||typeof g.name!=='string'||!g.name.trim()||!Number.isFinite(g.playtime_forever)||g.playtime_forever<0)) throw Error('Steam import requires appid, name and playtime_forever for each game.');
    return [...new Map(rows.filter(g=>g.playtime_forever>0).map(g=>['steam-'+g.appid,{id:'steam-'+g.appid,title:g.name,steamAppId:g.appid,kind:'played',release:'released',hours:g.playtime_forever/60,playtimeLabel:g.playtime_forever<120?g.playtime_forever+' min':(g.playtime_forever/60).toFixed(1)+' h',platform:'Steam',playedSource:'Steam GetOwnedGames (imported)',storeUrl:'https://store.steampowered.com/app/'+g.appid+'/'}])).values()];
  }
  function activeDeal(deal, today=new Date().toISOString().slice(0,10)) {
    if(!deal || deal.price>=deal.regular || deal.asOf>today) return false;
    return deal.expires ? today<=deal.expires : today===deal.asOf;
  }
  function ranked(games,state) { const map=new Map(games.map(g=>[g.id,g]));return normalize(state).rank.map(id=>map.get(id)).filter(Boolean); }
  root.GameState={normalize,toggleWatch,toggleUpcoming,partitionUpcoming,saveRating,prepareRatings,dismiss,move,merge,steamImport,activeDeal,ranked};
})(typeof globalThis!=='undefined'?globalThis:this);
