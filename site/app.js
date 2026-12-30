(() => {
  'use strict';
  const S=window.GameState, el=id=>document.getElementById(id), content=el('content'), dialog=el('dialog');
  const storageKey='game-chase.state.v1';
  const pages=['discover','watchlist','releases','deals','library'];
  const labels={discover:'Discover',watchlist:'Watchlist',releases:'Releases',deals:'Deals',library:'Library'};
  let catalog, games=[], state=S.normalize(), page='discover', timer, filters={q:'',genre:'all',sort:'recommended',library:'all',score:'all'};
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const url=v=>{try{const u=new URL(v);return u.protocol==='https:'?esc(u.href):'#';}catch{return '#';}};
  const link=(v,label,cls='')=>v?'<a class="'+cls+'" href="'+url(v)+'" target="_blank" rel="noopener noreferrer">'+esc(label)+'</a>':'';
  // Intl output is locale-dependent; use local calendar fields for sale expiry.
  const dateKey=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');};
  const dateLabel=v=>v?new Date(v+'T12:00:00').toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'}):'Not recorded';
  const money=(v,c='USD')=>new Intl.NumberFormat('en-US',{style:'currency',currency:c}).format(v);
  const get=id=>games.find(g=>g.id===id);
  const art=(g,hero=false)=>{
    const app=Number(g.steamAppId);
    const img=Number.isInteger(app)&&app>0?'<img src="https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/'+app+'/'+(hero?'library_hero.jpg':'header.jpg')+'" alt="" '+(hero?'fetchpriority="high"':'loading="lazy"')+' data-fallback-app="'+app+'">':'';
    return '<div class="'+(hero?'hero-art':'art')+'"><span class="fallback-title">'+esc(g.title)+'</span>'+img+'</div>';
  };
  const score=g=>g.score?'<a class="score" href="'+url(g.score.source)+'" target="_blank" rel="noopener noreferrer" aria-label="Metacritic '+esc(g.score.value)+' out of 100, '+esc(g.score.platform)+'"><b>'+esc(g.score.value)+'</b><span>MC</span></a>':'';
  const meta=g=>'<div class="meta">'+esc(g.release==='upcoming'?(g.releaseWindow||'TBA'):(g.year||'Release year unknown'))+(g.genres?.length?' · '+esc(g.genres.join(' / ')):'')+'</div>';
  const button=(action,id,label,cls='btn',extra='')=>'<button type="button" class="'+cls+'" data-action="'+action+'"'+(id?' data-id="'+esc(id)+'"':'')+' '+extra+'>'+label+'</button>';
  const watch=g=>button('watch',g.id,state.watched.includes(g.id)?'✓ Watching':'+ Watch',state.watched.includes(g.id)?'btn watched':'btn primary','aria-pressed="'+state.watched.includes(g.id)+'"');
  const favorite=g=>button('favorite',g.id,state.favorites.includes(g.id)?'★ Favorite':'☆ Favorite','btn '+(state.favorites.includes(g.id)?'favorite':''),'aria-pressed="'+state.favorites.includes(g.id)+'"');
  const details=g=>button('details',g.id,'Details','btn subtle');
  const discount=d=>Math.round(100*(1-d.price/d.regular));
  const dealLine=g=>g.deal&&S.activeDeal(g.deal,dateKey())?'<span class="tag">−'+discount(g.deal)+'%</span> <span class="deal-price">'+money(g.deal.price,g.deal.currency)+'</span>':'';
  const card=(g,{showDismiss=false,mode='normal'}={})=>'<article class="game-card">'+art(g)+'<div class="card-body"><div class="card-head"><h3>'+esc(g.title)+'</h3>'+score(g)+'</div>'+meta(g)+(mode==='deal'?'<div class="deal-price">'+money(g.deal.price,g.deal.currency)+' <del>'+money(g.deal.regular,g.deal.currency)+'</del> <span class="tag">−'+discount(g.deal)+'%</span></div><p>'+esc(g.deal.edition)+' · '+esc(g.deal.store)+' · '+(g.deal.expires?'Ends '+dateLabel(g.deal.expires):'No expiry reported')+'</p>':'<p>'+esc(g.pitch||g.playedSource||'')+'</p>')+(g.edition?'<div class="edition"><strong>Best edition</strong>'+esc(g.edition.name)+'</div>':'')+'<div class="actions">'+watch(g)+details(g)+(mode==='deal'?link(g.deal.url,'Store ↗','btn subtle'):'')+'</div>'+(showDismiss?button('dismiss',g.id,'Not interested','text-button'):'')+'</div></article>';
  const grid=(items,opts,emptyText)=>items.length?'<div class="grid">'+items.map(g=>card(g,opts)).join('')+'</div>':empty('Nothing here yet',emptyText||'Try changing your filters.');
  const empty=(title,body,action='')=>'<div class="empty"><h3>'+esc(title)+'</h3><p>'+esc(body)+'</p>'+action+'</div>';
  const heading=(title,sub,action='')=>'<div class="page-head"><div><h1>'+esc(title)+'</h1><p>'+esc(sub)+'</p></div>'+action+'</div>';
  const section=(title,sub,aside='')=>'<div class="section-head"><div><h2>'+esc(title)+'</h2><p>'+esc(sub)+'</p></div>'+aside+'</div>';
  function toast(message){clearTimeout(timer);el('toast').textContent=message;timer=setTimeout(()=>el('toast').textContent='',3500);}
  function commit(next){state=S.normalize(next);games=S.merge([...catalog.games,...state.custom],state.imported);try{localStorage.setItem(storageKey,JSON.stringify(state));}catch{toast('Browser storage is unavailable. Export a backup before leaving.');}render();}
  function select(name,options,value){return '<select aria-label="'+esc(name)+'" data-filter="'+name+'">'+options.map(([v,l])=>'<option value="'+esc(v)+'" '+(v===value?'selected':'')+'>'+esc(l)+'</option>').join('')+'</select>';}
  function filterBar(kind){
    const genres=[...new Set(games.filter(g=>g.kind===kind).flatMap(g=>g.genres||[]))].sort();
    return '<div class="filters"><input type="search" aria-label="Search games" placeholder="Search games…" data-filter="q" value="'+esc(filters.q)+'">'+select('genre',[['all','All genres'],...genres.map(x=>[x,x])],filters.genre)+(kind==='candidate'?select('score',[['all','All scores'],['90','90+ Metacritic'],['85','85+ Metacritic']],filters.score)+select('sort',[['recommended','Recommended'],['score','Metacritic score'],['newest','Newest release'],['title','Title A–Z']],filters.sort):select('library',[['all','All played'],['favorites','Favorites'],['steam','Steam hours imported']],filters.library)+select('sort',[['recommended','Most played'],['title','Title A–Z'],['newest','Newest release']],filters.sort))+'</div>';
  }
  function filtered(items){
    let out=items.filter(g=>[g.title,...(g.genres||[])].join(' ').toLowerCase().includes(filters.q.toLowerCase())&&(filters.genre==='all'||g.genres?.includes(filters.genre))&&(filters.score==='all'||(g.score?.value??0)>=Number(filters.score)));
    if(page==='library'){
      if(filters.library==='favorites') out=out.filter(g=>state.favorites.includes(g.id));
      if(filters.library==='steam') out=out.filter(g=>Number.isFinite(g.hours));
    }
    if(filters.sort==='title') out.sort((a,b)=>a.title.localeCompare(b.title));
    else if(filters.sort==='score') out.sort((a,b)=>(b.score?.value??-1)-(a.score?.value??-1));
    else if(filters.sort==='newest') out.sort((a,b)=>(b.year??0)-(a.year??0));
    else if(page==='library') out.sort((a,b)=>(b.hours??-1)-(a.hours??-1)||a.title.localeCompare(b.title));
    return out;
  }
  function candidates(){return games.filter(g=>g.kind==='candidate'&&!state.watched.includes(g.id)&&!state.dismissed.includes(g.id));}
  function discover(){
    const remaining=candidates(), featured=remaining.find(g=>g.featured);
    return heading('Find your next great game.','A carefully curated radar for one or two exceptional games a year.')+
      (featured?'<article class="hero"><div class="hero-content"><span class="eyebrow">Featured recommendation</span><h2>'+esc(featured.title)+'</h2><div class="meta">'+score(featured)+' · '+esc(featured.year)+' · '+esc(featured.genres.join(' / '))+'</div><p>'+esc(featured.pitch)+'</p><div class="actions">'+watch(featured)+details(featured)+button('dismiss',featured.id,'Not interested','text-button')+'</div></div>'+art(featured,true)+'</article>':'')+
      section('On your radar','Candidates based on RPGs, open worlds and acclaimed recent releases.',state.dismissed.length?button('restore',null,'Restore dismissed','btn subtle'):'')+filterBar('candidate')+'<div id="results">'+discoverResults()+'</div>';
  }
  function discoverResults(){const hasFilter=filters.q||filters.genre!=='all'||filters.score!=='all'||filters.sort!=='recommended';return grid(filtered(candidates()).filter(g=>hasFilter||!g.featured),{showDismiss:true},'No matching candidates. Change filters or restore dismissed games.');}
  function watchlist(){
    const items=S.ranked(games,state);
    return heading('Your watchlist','Rank the games you actually want to play next. Your order stays yours.', '<div class="actions"><a class="btn primary" href="#discover">+ Find games</a>'+button('add',null,'Add a game','btn')+'</div>')+
      (items.length?'<div class="note">Initial order follows your notes · use the arrows to set your actual priority order.</div><div class="list">'+items.map((g,i)=>'<article class="list-row"><span class="rank">'+(i+1)+'</span>'+art(g)+'<div><h3>'+esc(g.title)+'</h3>'+meta(g)+(g.score?'<p>'+score(g)+' · '+esc(g.score.platform)+'</p>':'')+(g.watchCategory?'<p class="category">'+esc(g.watchCategory)+'</p>':'')+(g.note?'<p>'+esc(g.note)+'</p>':'')+(g.edition?'<p>Best edition: '+esc(g.edition.name)+'</p>':'')+(g.deal&&S.activeDeal(g.deal,dateKey())?'<p>'+dealLine(g)+'</p>':'')+'</div><div class="row-controls">'+button('up',g.id,'↑','icon-button','aria-label="Move '+esc(g.title)+' up" '+(i===0?'disabled':''))+button('down',g.id,'↓','icon-button','aria-label="Move '+esc(g.title)+' down" '+(i===items.length-1?'disabled':''))+details(g)+button('watch',g.id,'Remove','btn subtle','aria-label="Remove '+esc(g.title)+' from watchlist"')+'</div></article>').join('')+'</div>':empty('Build your shortlist','Watch a candidate from Discover to add it here, then put it in priority order.','<a href="#discover" class="btn primary">Explore recommendations</a>'));
  }
  function releases(){
    const upcoming=games.filter(g=>g.release==='upcoming').sort((a,b)=>(a.year??9999)-(b.year??9999));
    const watched=upcoming.filter(g=>state.watched.includes(g.id)), others=upcoming.filter(g=>!state.watched.includes(g.id)&&!state.dismissed.includes(g.id));
    return heading('Upcoming releases','Keep track of what’s coming without committing to a preorder.')+
      section('Watching','Release windows for your tracked games.')+
      (watched.length?grid(watched,{}):empty('No upcoming games watched','Add an upcoming game from the recommendations below.'))+
      '<div class="next-section">'+section('More to consider','Announced games and expansions.')+grid(others,{},'No additional upcoming games.')+'</div>';
  }
  function deals(){
    const available=games.filter(g=>S.activeDeal(g.deal,dateKey())).sort((a,b)=>discount(b.deal)-discount(a.deal));
    const watched=available.filter(g=>state.watched.includes(g.id)), others=available.filter(g=>!state.watched.includes(g.id)&&!state.dismissed.includes(g.id));
    const expired=games.filter(g=>state.watched.includes(g.id)&&g.deal&&!S.activeDeal(g.deal,dateKey()));
    return heading('Deals & editions','Buy the right version, not just the cheapest one.')+
      '<div class="note">USD price snapshots from '+dateLabel(catalog.updatedAt)+'. Prices can change; verify each offer on its store page. Offers with no known end date are shown only on their observation date.</div>'+
      section('Your watched deals','Current dated offers for your watchlist.')+(watched.length?grid(watched,{mode:'deal'}):empty('No active watched deals','Watch games to track their deals. Expired prices are never presented as current.'))+
      (expired.length?'<div class="next-section">'+section('Needs a new price check','Past snapshots for watched games.')+'<div class="list">'+expired.map(g=>'<div class="note">'+esc(g.title)+' · '+esc(g.deal.edition)+' · Last seen '+money(g.deal.price,g.deal.currency)+' on '+dateLabel(g.deal.asOf)+' · '+link(g.deal.url,'Check store ↗')+'</div>').join('')+'</div></div>':'')+
      '<div class="next-section">'+section('Other offers','Deals on suggested games, not yet on your watchlist.')+grid(others,{mode:'deal'},'No unexpired offers in the catalog. Check again after the next refresh.')+'</div>';
  }
  function library(){
    const played=games.filter(g=>g.kind==='played'), known=played.filter(g=>Number.isFinite(g.hours));
    return heading('Your game library','Played history and the favorites that shape future recommendations.',button('settings',null,'Import Steam history','btn primary'))+
      '<div class="stats"><div class="stat"><strong>'+played.length+'</strong><span>Known played games</span></div><div class="stat"><strong>'+ (known.length?Math.round(known.reduce((n,g)=>n+g.hours,0)).toLocaleString():'—')+'</strong><span>Recorded Steam hours</span></div><div class="stat"><strong>'+played.filter(g=>state.favorites.includes(g.id)).length+'</strong><span>Confirmed favorites</span></div></div>'+
      (known.length?'<div class="note">Steam playtime recorded for '+known.length+' games. Other platforms and missing hours are not estimated.</div>':'<div class="note">Starter history is based on previously discussed games, not a full Steam import. Import real Steam playtime to complete the library.</div>')+
      filterBar('played')+'<div id="results">'+libraryResults()+'</div>';
  }
  function libraryResults(){const items=filtered(games.filter(g=>g.kind==='played'));return items.length?'<div class="list">'+items.map(g=>'<article class="list-row library-row">'+art(g)+'<div><h3>'+esc(g.title)+'</h3>'+meta(g)+'<p>'+esc(g.platform||'Platform unknown')+'</p></div><span class="hours">'+(g.playtimeLabel?esc(g.playtimeLabel):Number.isFinite(g.hours)?g.hours.toLocaleString(undefined,{maximumFractionDigits:1})+' h':'— h')+'</span><div class="row-controls">'+favorite(g)+details(g)+'</div></article>').join('')+'</div>':empty('No matching games','Change the filters or import your Steam history.');}
  function render(){
    if(!catalog)return;
    el('breadcrumb').textContent=labels[page];el('updated').textContent=dateLabel(catalog.updatedAt);el('watch-count').textContent=S.ranked(games,state).length;
    document.querySelectorAll('nav a').forEach(a=>a.dataset.page===page?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));
    content.innerHTML=({discover,watchlist,releases,deals,library}[page])();
  }
  function navigate(){let next=location.hash.slice(1);page=pages.includes(next)?next:'discover';filters={q:'',genre:'all',sort:'recommended',library:'all',score:'all'};render();window.scrollTo(0,0);}
  function openDialog(title,html){el('dialog-title').textContent=title;el('dialog-content').innerHTML=html;if(!dialog.open)dialog.showModal();}
  function showDetails(g){
    openDialog(g.title,art(g)+meta(g)+(g.score?'<p>'+score(g)+' · '+esc(g.score.platform)+' · '+dateLabel(g.score.asOf)+'</p>':'')+(g.pitch?'<p>'+esc(g.pitch)+'</p>':'')+(g.note?'<p>'+esc(g.note)+'</p>':'')+
      (g.releaseSource?'<p>Release: '+esc(g.releaseWindow||'TBA')+' · '+link(g.releaseSource,'Publisher announcement ↗')+'</p>':'')+
      (g.edition?'<hr><h3>Recommended edition</h3><strong>'+esc(g.edition.name)+'</strong><p>'+esc(g.edition.reason)+'</p>'+link(g.edition.url,'Compare editions ↗'):'')+
      (g.deal?'<hr><h3>'+ (S.activeDeal(g.deal,dateKey())?'Recorded offer':'Past offer — verify current price')+'</h3><p>'+esc(g.deal.edition)+' · '+money(g.deal.price,g.deal.currency)+' (regular '+money(g.deal.regular,g.deal.currency)+') · '+dateLabel(g.deal.asOf)+(g.deal.expires?' · Ends '+dateLabel(g.deal.expires):' · No end date known')+'</p>'+link(g.deal.url,'Check price ↗'):'')+
      (g.kind==='played'?'<hr><p>'+esc(g.playedSource||'Played history')+' · '+(g.playtimeLabel?esc(g.playtimeLabel)+' on Steam':Number.isFinite(g.hours)?g.hours+' Steam hours':'Hours not recorded')+'</p>':'')+
      '<hr><div class="actions">'+(g.kind==='played'?favorite(g)+watch(g):watch(g))+link(g.storeUrl,'Game page ↗','btn subtle')+'</div>');
  }
  function settings(){openDialog('Data & settings','<h3>Steam play history</h3><p>Import a Steam GetOwnedGames JSON response that includes app names and lifetime playtime. It stays on this device. A repository import can also update the shared catalog (see README).</p>'+button('import-steam',null,'Import Steam JSON','btn primary')+'<hr><h3>Your personal selections</h3><p>Watchlist order, dismissed games, favorites, and locally imported Steam hours are stored in this browser. Export a backup to transfer devices or before clearing site data.</p><div class="actions">'+button('export',null,'Export backup','btn')+button('import-backup',null,'Import backup','btn')+'</div><hr><h3>Catalog refresh</h3><p>Catalog data is maintained separately from your choices. Last refresh: '+dateLabel(catalog.updatedAt)+'. A future static site update does not overwrite your browser choices. Export a backup if you want Codex to see your latest decisions.</p><hr><h3>Hardware notes</h3><p>'+esc((catalog.profile.hardwareNotes||[]).join(' · '))+'</p>');}
  function download(){const blob=new Blob([JSON.stringify(state,null,2)+'\n'],{type:'application/json'}), ref=URL.createObjectURL(blob), a=document.createElement('a');a.href=ref;a.download='game-chase-backup.json';a.click();setTimeout(()=>URL.revokeObjectURL(ref),1000);toast('Backup exported.');}
  document.addEventListener('click',e=>{
    const b=e.target.closest('[data-action]');if(!b||!catalog)return;
    const id=b.dataset.id,g=get(id),action=b.dataset.action;
    const wasOpen=dialog.open;
    if(action==='watch'&&g){const was=state.watched.includes(id);commit(S.toggleWatch(state,id));toast(was?'Removed from watchlist.':'Added to watchlist.');if(wasOpen)showDetails(get(id));}
    else if(action==='dismiss'&&g){commit(S.dismiss(state,id));toast('Recommendation dismissed.');}
    else if(action==='restore'){commit({...state,dismissed:[]});toast('Dismissed recommendations restored.');}
    else if(action==='favorite'&&g){commit(S.toggleFavorite(state,id));toast(state.favorites.includes(id)?'Favorite saved.':'Favorite removed.');if(wasOpen)showDetails(get(id));}
    else if(action==='up'||action==='down'){commit(S.move(state,id,action==='up'?-1:1));const replacement=[...content.querySelectorAll('[data-action]')].find(x=>x.dataset.id===id&&x.dataset.action===action&&!x.disabled);(replacement||[...content.querySelectorAll('[data-action]')].find(x=>x.dataset.id===id&&!x.disabled))?.focus();}
    else if(action==='details'&&g)showDetails(g);
    else if(action==='settings')settings();
    else if(action==='add')openDialog('Add a game','<form id="add-game"><label>Game title<input name="title" required maxlength="120" placeholder="Game title"></label><label>Release status<select name="release"><option value="released">Released</option><option value="upcoming">Upcoming / TBA</option></select></label><label>Game URL (optional)<input name="storeUrl" type="url" placeholder="https://…"></label><button class="btn primary" type="submit">Add to watchlist</button></form>');
    else if(action==='close')dialog.close();
    else if(action==='export')download();
    else if(action==='import-backup')el('backup-file').click();
    else if(action==='import-steam')el('steam-file').click();
  });
  document.addEventListener('submit',e=>{
    if(e.target.id!=='add-game')return;e.preventDefault();const data=new FormData(e.target),title=String(data.get('title')).trim();if(!title)return;
    const match=games.find(g=>g.title.toLowerCase()===title.toLowerCase());
    if(match){if(!state.watched.includes(match.id))commit(S.toggleWatch(state,match.id));dialog.close();toast('This game is on your watchlist.');return;}
    const id='manual-'+Date.now()+'-'+Math.random().toString(36).slice(2,8),storeUrl=String(data.get('storeUrl')||'');
    if(storeUrl&&url(storeUrl)==='#'){toast('Enter a valid HTTPS game URL.');return;}
    commit(S.toggleWatch({...state,custom:[...state.custom,{id,title,release:data.get('release'),storeUrl}]},id));dialog.close();toast('Game added to watchlist.');
  });
  document.addEventListener('input',e=>{const name=e.target.dataset.filter;if(!name)return;filters[name]=e.target.value;const result=el('results');if(result)result.innerHTML=page==='library'?libraryResults():discoverResults();});
  document.addEventListener('error',e=>{const img=e.target;if(img instanceof HTMLImageElement && img.dataset.fallbackApp){if(img.src.endsWith('/library_hero.jpg'))img.src='https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/'+img.dataset.fallbackApp+'/header.jpg';else img.hidden=true;}},true);
  for(const [input,kind] of [['backup-file','backup'],['steam-file','steam']])el(input).addEventListener('change',async e=>{
    try{const file=e.target.files[0];if(!file)return;const raw=JSON.parse(await file.text());
      if(kind==='backup'){
        if(raw?.version!==1||!Array.isArray(raw.watched)||!Array.isArray(raw.rank)||!Array.isArray(raw.favorites)||!Array.isArray(raw.dismissed)||!Array.isArray(raw.imported))throw Error('This is not a Game Chase v1 backup.');
        if(!confirm('Replace your current personal selections with this backup?'))return;
        commit(raw);toast('Backup restored.');
      } else {const imported=S.steamImport(raw);commit({...state,imported:S.merge(state.imported,imported)});toast('Imported '+imported.length+' played Steam games.');}
      dialog.close();
    }catch(err){toast(err.message||'Import failed.');}finally{e.target.value='';}
  });
  window.addEventListener('hashchange',navigate);
  async function boot(){
    try{if(window.GAME_CHASE_CATALOG){catalog=window.GAME_CHASE_CATALOG;}else{const response=await fetch('data/catalog.json');if(!response.ok)throw Error('Could not load catalog');catalog=await response.json();}if(catalog.schemaVersion!==1||!Array.isArray(catalog.games))throw Error('Unsupported catalog version');try{const saved=localStorage.getItem(storageKey);state=S.normalize(saved?JSON.parse(saved):{watched:catalog.profile.defaultWatched||[],favorites:catalog.profile.defaultFavorites||[]});}catch{state=S.normalize();toast('Saved selections couldn’t be read. You can restore a backup.');}games=S.merge([...catalog.games,...state.custom],state.imported);navigate();}
    catch(err){content.innerHTML=empty('Catalog could not load','Run make run and open the local HTTP address, or reload the deployed site.');console.error(err);}
  }
  boot();
})();
