/* Pure state helpers, shared by the UI and tests. */
(function (root) {
  'use strict';
  const unique = xs => [...new Set(xs)];
  const cleanImport=g=>({id:g.id,title:g.title,steamAppId:g.steamAppId,kind:'played',release:'released',hours:g.hours,playtimeLabel:typeof g.playtimeLabel==='string'?g.playtimeLabel:undefined,platform:'Steam',playedSource:'Steam GetOwnedGames (imported)',storeUrl:'https://store.steampowered.com/app/'+g.steamAppId+'/'});
  function normalize(raw = {}) {
    raw=raw||{};
    const ids = list => unique(Array.isArray(list) ? list.filter(x => typeof x === 'string' && x.length > 0) : []);
    const watched = ids(raw.watched);
    return {version:1, watched, dismissed:ids(raw.dismissed).filter(id=>!watched.includes(id)), favorites:ids(raw.favorites),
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
  function dismiss(state,id) {
    const s=normalize(state);
    if(!s.watched.includes(id) && !s.dismissed.includes(id)) s.dismissed.push(id);
    return s;
  }
  function toggleFavorite(state,id) {
    const s=normalize(state); s.favorites=s.favorites.includes(id)?s.favorites.filter(x=>x!==id):[...s.favorites,id]; return s;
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
  root.GameState={normalize,toggleWatch,dismiss,toggleFavorite,move,merge,steamImport,activeDeal,ranked};
})(typeof globalThis!=='undefined'?globalThis:this);
