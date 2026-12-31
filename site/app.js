(() => {
  'use strict';
  const S=window.GameState, el=id=>document.getElementById(id), content=el('content'), dialog=el('dialog');
  const local=location.protocol==='file:'||['localhost','127.0.0.1','[::1]','::1'].includes(location.hostname);
  const editable=local&&document.body.dataset.editable==='true'&&
    (!location.search||new URLSearchParams(location.search).get('view')!=='published');
  const browsingActions=['details','close'];
  if(!editable)document.querySelectorAll('[data-preview-only]').forEach(control=>control.remove());
  const storageKey='game-chase.state.v1';
  let previewServer=false, snapshotTag=null, saveQueue=Promise.resolve();
  let pendingSaves=0, changeVersion=0, saveBlocked=false, refreshBusy=false;
  const selectionRevisionKey='game-chase.selection-revision';
  const releaseRevisionKey='game-chase.release-separation';
  const pages=['library','discover','releases','deals'];
  const labels={library:'Library',discover:'Discover',releases:'Releases',deals:'Deals'};
  let catalog, games=[], state=S.normalize(), page='discover', timer, filters={q:'',genre:'all',sort:'recommended',score:'all'};
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const url=v=>{try{const u=new URL(v);return u.protocol==='https:'?esc(u.href):'#';}catch{return '#';}};
  const link=(v,label,cls='')=>v?'<a class="'+cls+'" href="'+url(v)+'" target="_blank" rel="noopener noreferrer">'+esc(label)+'</a>':'';
  // Intl output is locale-dependent; use local calendar fields for sale expiry.
  const dateKey=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');};
  const dateLabel=v=>v?new Date(v+'T12:00:00').toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'}):'Not recorded';
  const money=(v,c='USD')=>new Intl.NumberFormat('en-US',{style:'currency',currency:c}).format(v);
  const ratingFor=g=>state.ratings.find(r=>r.gameId===g.id||r.id===g.ratingId||r.id==='game-'+g.id);
  function libraryGames(){
    const linked=new Set(state.ratings.map(r=>r.gameId).filter(Boolean));
    const entries=games.filter(g=>g.kind==='played'||linked.has(g.id));
    for(const r of state.ratings){
      if(!r.gameId||!games.some(g=>g.id===r.gameId)){
        if(r.id.startsWith('game-')&&games.some(g=>g.id===r.id.slice(5)))continue;
        entries.push({id:'personal-'+r.id,ratingId:r.id,title:r.title,kind:'played',release:'released',genres:[],playedSource:'Personal rating'});
      }
    }
    return entries;
  }
  const get=id=>games.find(g=>g.id===id)||libraryGames().find(g=>g.id===id);
  const art=(g,hero=false)=>{
    if(g.artwork){
      const contain=g.artworkFit==='contain', src=esc(g.artwork);
      return '<div class="'+(hero?'hero-art':'art')+(contain?' contain-art':'')+'"><span class="fallback-title">'+esc(g.title)+'</span>'+
        (contain?'<img class="art-backdrop" src="'+src+'" alt="" aria-hidden="true" loading="lazy" data-local-art="true">':'')+
        '<img class="art-cover" src="'+src+'" alt="" '+(hero?'fetchpriority="high"':'loading="lazy"')+' data-local-art="true"></div>';
    }
    const app=Number(g.steamAppId);
    const img=Number.isInteger(app)&&app>0?'<img src="https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/'+app+'/'+(hero?'library_hero.jpg':'header.jpg')+'" alt="" '+(hero?'fetchpriority="high"':'loading="lazy"')+' data-fallback-app="'+app+'">':'';
    return '<div class="'+(hero?'hero-art':'art')+'"><span class="fallback-title">'+esc(g.title)+'</span>'+img+'</div>';
  };
  const score=g=>g.score?'<a class="score" href="'+url(g.score.source)+'" target="_blank" rel="noopener noreferrer" aria-label="Metacritic '+esc(g.score.value)+' out of 100, '+esc(g.score.platform)+'"><b>'+esc(g.score.value)+'</b><span>MC</span></a>':'';
  const meta=g=>'<div class="meta">'+esc(g.release==='upcoming'?(g.releaseWindow||'TBA'):(g.year||'Release year unknown'))+(g.genres?.length?' · '+esc(g.genres.join(' / ')):'')+'</div>';
  const button=(action,id,label,cls='btn',extra='')=>!editable&&!browsingActions.includes(action)?'':'<button type="button" class="'+cls+'" data-action="'+action+'"'+(id?' data-id="'+esc(id)+'"':'')+' '+extra+'>'+label+'</button>';
  const watch=g=>{if(!editable)return '';const active=(g.release==='upcoming'?state.upcoming:state.watched).includes(g.id);return button('watch',g.id,active?(g.release==='upcoming'?'✓ Tracking':'✓ Watching'):g.release==='upcoming'?'+ Track release':'+ Watch',active?'btn watched':'btn primary','aria-pressed="'+active+'"');};
  const video=g=>link(g.videoUrl||'https://www.youtube.com/results?search_query='+encodeURIComponent(g.title+' gameplay trailer'),g.videoLabel|| (g.videoUrl?'YouTube trailer':'Find gameplay on YouTube'),'btn subtle');
  const artNote=g=>g.artworkNote?'<div class="art-note">'+esc(g.artworkNote)+'</div>':'';
  const details=g=>button('details',g.id,'Details','btn subtle');
  function steamBadges(g){
    const steam=g.steam;
    if(steam?.status==='unavailable')return '<span class="steam-badge off-steam">Not on Steam</span>';
    if((!steam&&!g.steamAppId)||steam?.status==='unconfirmed')return '<span class="steam-badge">Steam unconfirmed</span>';
    const appId=steam?.appId||g.steamAppId;
    const store='https://store.steampowered.com/app/'+appId+'/';
    const strong=steam?.deck==='verified'&&steam.controller==='full'&&steam.cloud&&steam.achievements;
    const label=steam?.status==='upcoming'?'Coming to Steam':strong?'Steam · Strong support':'On Steam';
    const badges=[link(store,label,'steam-badge steam-store')];
    if(steam?.deck){
      const rating={verified:'Verified',playable:'Playable',unsupported:'Unsupported',unknown:'Unknown'}[steam.deck];
      badges.push('<span class="steam-badge deck-'+steam.deck+'">Steam Deck '+rating+'</span>');
      if(steam.cloud)badges.push('<span class="steam-badge">Steam Cloud</span>');
      if(steam.achievements)badges.push('<span class="steam-badge">Achievements</span>');
      if(steam.controller==='full')badges.push('<span class="steam-badge">Full controller</span>');
      if(steam.controller==='partial')badges.push('<span class="steam-badge">Partial controller</span>');
    }
    return '<div class="steam-badges">'+badges.join('')+'</div>';
  }
  function steamDetails(g){
    const notes=g.steam?.deckNotes||[];
    return '<hr><h3>Steam support</h3>'+steamBadges(g)+
      (notes.length?'<p>'+esc(notes.join(' '))+'</p>':'')+
      (g.steam?.deck?'<p>Strong support means Valve rates the game Deck Verified and Steam lists cloud saves, achievements and full controller support.</p>'+
        link('https://www.steamdeck.com/en/verified','Valve’s compatibility ratings ↗'):'');
  }
  const discount=d=>Math.round(100*(1-d.price/d.regular));
  const dealLine=g=>g.deal&&S.activeDeal(g.deal,dateKey())?'<span class="tag">−'+discount(g.deal)+'%</span> <span class="deal-price">'+money(g.deal.price,g.deal.currency)+'</span>':'';
  const gameCard=(g,body,variant='')=>'<article class="game-card'+(variant?' '+variant:'')+'">'+art(g)+'<div class="card-body">'+body+'</div></article>';
  const card=(g,{showDismiss=false,mode='normal'}={})=>gameCard(g,
    '<div class="card-head"><h3>'+esc(g.title)+'</h3>'+score(g)+'</div>'+meta(g)+artNote(g)+
    (mode==='deal'?'<div class="deal-price">'+money(g.deal.price,g.deal.currency)+' <del>'+money(g.deal.regular,g.deal.currency)+'</del> <span class="tag">−'+discount(g.deal)+'%</span></div><p>'+esc(g.deal.edition)+' · '+esc(g.deal.store)+' · '+(g.deal.expires?'Ends '+dateLabel(g.deal.expires):'No expiry reported')+'</p>'
      :steamBadges(g)+'<p>'+esc(g.pitch||g.playedSource||'')+'</p>')+
    (g.edition?'<div class="edition"><strong>Best edition</strong>'+esc(g.edition.name)+'</div>':'')+
    '<div class="actions">'+watch(g)+details(g)+video(g)+(mode==='deal'?link(g.deal.url,'Store ↗','btn subtle'):'')+'</div>'+
    (showDismiss?button('dismiss',g.id,'Not interested','text-button'):''));
  const grid=(items,opts,emptyText)=>items.length?'<div class="grid">'+items.map(g=>card(g,opts)).join('')+'</div>':empty('Nothing here yet',emptyText||'Try changing your filters.');
  const empty=(title,body,action='')=>'<div class="empty"><h3>'+esc(title)+'</h3><p>'+esc(body)+'</p>'+action+'</div>';
  const heading=(title,sub,action='')=>'<div class="page-head"><div><h1>'+esc(title)+'</h1><p>'+esc(sub)+'</p></div>'+action+'</div>';
  const section=(title,sub,aside='')=>'<div class="section-head"><div><h2>'+esc(title)+'</h2><p>'+esc(sub)+'</p></div>'+aside+'</div>';
  function toast(message){clearTimeout(timer);el('toast').textContent=message;timer=setTimeout(()=>el('toast').textContent='',3500);}
  function persistSnapshot(){
    if(previewServer){
      if(saveBlocked)return;
      const snapshot=JSON.stringify(state);
      pendingSaves++;
      saveQueue=saveQueue.then(async()=>{
        if(saveBlocked)return;
        const response=await fetch('/api/personal',{method:'PUT',headers:{'Content-Type':'application/json','X-Game-Chase-Preview':'1','If-Match':snapshotTag},body:snapshot});
        if(response.status===409)throw Error('The shared snapshot changed. Export your browser copy before reloading.');
        if(!response.ok)throw Error('Could not save the site snapshot.');
        snapshotTag=response.headers.get('ETag')||snapshotTag;
      }).catch(error=>{
        saveBlocked=true;
        el('mode-label').textContent='Save needs attention';
        toast(error.message||'Could not save the site snapshot. Export your browser copy before reloading.');
      }).finally(()=>pendingSaves--);
    }
  }
  async function refreshSnapshot(){
    if(!previewServer||pendingSaves||saveBlocked||refreshBusy||dialog.open||document.visibilityState==='hidden')return;
    const version=changeVersion, tag=snapshotTag;
    refreshBusy=true;
    try{
      const response=await fetch('/api/personal',{headers:{'X-Game-Chase-Preview':'1'},cache:'no-store'});
      const nextTag=response.headers.get('ETag');
      if(!response.ok||!nextTag||nextTag===tag)return;
      const raw=await response.json();
      if(!raw||changeVersion!==version||snapshotTag!==tag||pendingSaves||saveBlocked||dialog.open)return;
      const normalized=S.normalize(raw);
      state=S.prepareRatings(S.partitionUpcoming(normalized,[...catalog.games,...normalized.custom]),catalog.profile);
      games=S.merge([...catalog.games,...state.custom],state.imported);
      snapshotTag=nextTag;
      try{localStorage.setItem(storageKey,JSON.stringify(state));}catch{}
      render();
    }catch{}finally{refreshBusy=false;}
  }
  function commit(next){if(!editable)return;changeVersion++;const normalized=S.normalize(next);games=S.merge([...catalog.games,...normalized.custom],normalized.imported);state=S.prepareRatings(S.partitionUpcoming(normalized,games),catalog.profile);try{localStorage.setItem(storageKey,JSON.stringify(state));}catch{toast('Browser storage is unavailable. Export a backup before leaving.');}
    persistSnapshot();
    render();
    return saveQueue;
  }
  function select(name,options,value){return '<select aria-label="'+esc(name)+'" data-filter="'+name+'">'+options.map(([v,l])=>'<option value="'+esc(v)+'" '+(v===value?'selected':'')+'>'+esc(l)+'</option>').join('')+'</select>';}
  function filterBar(kind){
    const genres=[...new Set(games.filter(g=>g.kind===kind).flatMap(g=>g.genres||[]))].sort();
    return '<div class="filters"><input type="search" aria-label="Search games" placeholder="Search games…" data-filter="q" value="'+esc(filters.q)+'">'+select('genre',[['all','All genres'],...genres.map(x=>[x,x])],filters.genre)+(kind==='candidate'?select('score',[['all','All scores'],['90','90+ Metacritic'],['85','85+ Metacritic']],filters.score)+select('sort',[['recommended','Recommended'],['score','Metacritic score'],['newest','Newest release'],['title','Title A–Z']],filters.sort):select('sort',[['recommended','Most played'],['title','Title A–Z'],['newest','Newest release']],filters.sort))+'</div>';
  }
  function filtered(items){
    let out=items.filter(g=>[g.title,...(g.genres||[])].join(' ').toLowerCase().includes(filters.q.toLowerCase())&&(filters.genre==='all'||g.genres?.includes(filters.genre))&&(filters.score==='all'||(g.score?.value??0)>=Number(filters.score)));
    if(filters.sort==='title') out.sort((a,b)=>a.title.localeCompare(b.title));
    else if(filters.sort==='score') out.sort((a,b)=>(b.score?.value??-1)-(a.score?.value??-1));
    else if(filters.sort==='newest') out.sort((a,b)=>(b.year??0)-(a.year??0));
    else if(page==='library') out.sort((a,b)=>(b.hours??-1)-(a.hours??-1)||a.title.localeCompare(b.title));
    return out;
  }
  function candidates(){
    const order=catalog.profile.discover?.order||[];
    const priority=new Map(order.map((id,index)=>[id,index]));
    const rank=g=>priority.get(g.id)??order.length;
    return games.filter(g=>g.kind==='candidate'&&g.release!=='upcoming'&&!state.watched.includes(g.id)&&!state.dismissed.includes(g.id))
      .sort((a,b)=>rank(a)-rank(b));
  }
  function discover(){
    const profile=catalog.profile.discover;
    const featured=candidates().find(g=>defaultScore()==='all'||g.score?.value>=Number(defaultScore()));
    const intro=profile?'<section class="discover-intro"><span class="eyebrow">What I look for in a game</span>'+
      '<h1>'+esc(profile.heading)+'</h1><div>'+profile.paragraphs.map(p=>'<p>'+esc(p)+'</p>').join('')+'</div></section>':
      heading('Find your next great game.','');
    return intro+'<div id="featured-pick" '+(hasDiscoverFilter()?'hidden':'')+'>'+
      (featured?'<article class="hero"><div class="hero-content"><span class="eyebrow">My top pick</span><h2>'+esc(featured.title)+'</h2><div class="meta">'+score(featured)+' · '+esc(featured.year)+' · '+esc(featured.genres.join(' / '))+'</div>'+steamBadges(featured)+'<p>'+esc(featured.pitch)+'</p><div class="actions">'+watch(featured)+details(featured)+button('dismiss',featured.id,'Not interested','text-button')+'</div></div>'+art(featured,true)+'</article>':'')+
      '</div>'+section('Games on my radar','',state.dismissed.length?button('restore',null,'Restore dismissed','btn subtle'):'')+filterBar('candidate')+'<div id="results">'+discoverResults()+'</div>';
  }
  function hasDiscoverFilter(){
    return Boolean(filters.q||filters.genre!=='all'||filters.score!==defaultScore()||filters.sort!=='recommended');
  }
  function discoverResults(){
    const hasFilter=hasDiscoverFilter();
    const results=filtered(candidates());
    if(!hasFilter&&results.length===1)return '';
    return grid(hasFilter?results:results.slice(1),{showDismiss:true},editable?'No matching candidates. Change filters or restore dismissed games.':'No matching candidates. Try different filters.');
  }
  function watchlist(){
    const items=S.ranked(games,state).filter(g=>g.release==='released');
    const actions=editable?'<div class="actions"><a class="btn primary" href="#discover">+ Find games</a>'+button('add',null,'Add a game','btn')+'</div>':'';
    const cards=items.map((g,i)=>{
      const move=(direction,arrow,disabled)=>button(direction,g.id,arrow,'icon-button',
        'aria-label="Move '+esc(g.title)+' '+direction+'" '+(disabled?'disabled':''));
      return gameCard(g,
        '<div class="watch-summary"><span class="rank">'+(i+1)+'</span><div><h3>'+esc(g.title)+'</h3>'+meta(g)+artNote(g)+
        (g.score?'<div class="meta">'+score(g)+' · '+esc(g.score.platform)+'</div>':'')+
        '</div></div>'+steamBadges(g)+
        (g.pitch?'<p class="watch-pitch">'+esc(g.pitch)+'</p>':'')+
        (g.watchCategory?'<p class="category">'+esc(g.watchCategory)+'</p>':'')+
        (g.note?'<p>'+esc(g.note)+'</p>':'')+
        (g.edition?'<p>Best edition: '+esc(g.edition.name)+'</p>':'')+
        (g.deal&&S.activeDeal(g.deal,dateKey())?'<div class="watch-price">'+dealLine(g)+'</div>':'')+
        '<div class="actions">'+video(g)+details(g)+'</div>'+
        (editable?'<div class="actions watch-controls">'+move('up','↑',i===0)+move('down','↓',i===items.length-1)+
        button('watch',g.id,'Remove','btn subtle','aria-label="Remove '+esc(g.title)+' from watchlist"')+'</div>':''),
        'watch-card');
    });
    return heading('Your watchlist',editable?'Use the arrows to rank the games you want to play next.':'',actions)+
      (cards.length?'<div class="grid watch-grid">'+cards.join('')+'</div>':empty(editable?'Build your shortlist':'No games on the watchlist',editable?'Add a game from Discover.':''))+
      upcomingReleases();
  }
  function upcomingReleases(){
    const upcoming=games.filter(g=>g.release==='upcoming').sort((a,b)=>(a.year??9999)-(b.year??9999));
    const tracked=upcoming.filter(g=>state.upcoming.includes(g.id));
    const others=upcoming.filter(g=>!state.upcoming.includes(g.id));
    return '<section class="next-section" id="upcoming-releases">'+section('Upcoming releases','')+
      grid([...tracked,...others],{},'No upcoming games in the catalog.')+'</section>';
  }
  function deals(){
    const available=games.filter(g=>g.release!=='upcoming'&&S.activeDeal(g.deal,dateKey())).sort((a,b)=>discount(b.deal)-discount(a.deal));
    const watched=available.filter(g=>state.watched.includes(g.id)), others=available.filter(g=>!state.watched.includes(g.id)&&!state.dismissed.includes(g.id));
    const expired=games.filter(g=>g.release!=='upcoming'&&state.watched.includes(g.id)&&g.deal&&!S.activeDeal(g.deal,dateKey()));
    return heading('Deals & editions','Buy the right version, not just the cheapest one.')+
      '<div class="note">USD price snapshots from '+dateLabel(catalog.updatedAt)+'. Prices can change; verify each offer on its store page. Offers with no known end date are shown only on their observation date.</div>'+
      section('Your watched deals','Current dated offers for your watchlist.')+(watched.length?grid(watched,{mode:'deal'}):empty('No active watched deals',editable?'Watch games to track their deals. Expired prices are never presented as current.':''))+
      (expired.length?'<div class="next-section">'+section('Needs a new price check','Past snapshots for watched games.')+'<div class="list">'+expired.map(g=>'<div class="note">'+esc(g.title)+' · '+esc(g.deal.edition)+' · Last seen '+money(g.deal.price,g.deal.currency)+' on '+dateLabel(g.deal.asOf)+' · '+link(g.deal.url,'Check store ↗')+'</div>').join('')+'</div></div>':'')+
      '<div class="next-section">'+section('Other offers','Deals on suggested games, not yet on your watchlist.')+grid(others,{mode:'deal'},'No unexpired offers in the catalog. Check again after the next refresh.')+'</div>';
  }
  function library(){
    return heading('Your game library','Your games, ranked by personal rating. Unrated games appear at the end.',
      editable?'<div class="actions">'+button('add-rating',null,'Add a game','btn primary')+button('settings',null,'Import Steam history','btn')+'</div>':'')+
      '<div id="results">'+libraryResults()+'</div>';
  }
  function libraryResults(){
    const items=libraryGames().sort((a,b)=>{
      const ar=ratingFor(a)?.score??-1,br=ratingFor(b)?.score??-1;
      const aReviewed=Boolean(ratingFor(a)?.review?.trim()), bReviewed=Boolean(ratingFor(b)?.review?.trim());
      return br-ar || Number(bReviewed)-Number(aReviewed) || (ratingFor(a)?.title||a.title).localeCompare(ratingFor(b)?.title||b.title);
    });
    return items.length?'<div class="grid library-grid">'+items.map(g=>{
      const r=ratingFor(g)||{id:'game-'+g.id,gameId:g.id,title:g.title,category:'games',score:null};
      const hours=Number.isFinite(g.hours)?'<span class="hours">'+esc(g.playtimeLabel||g.hours.toLocaleString(undefined,{maximumFractionDigits:1})+' h')+' <small>Steam</small></span>':'';
      const review=r.review||'', shots=r.screenshots||[];
      const words=review.trim().replace(/\s+/g,' '), chars=Array.from(words);
      const shortened=chars.length>200, excerpt=shortened?chars.slice(0,200).join('').replace(/\s+\S*$/,'')+'…':words;
      const expandLabel=review?'Read more':'View '+shots.length+' screenshot'+(shots.length===1?'':'s');
      const preview=(review||shots.length)?'<details class="review-preview"><summary>'+
        (review?'<span class="review-excerpt">'+esc(excerpt)+'</span>':'')+
        '<span class="review-expand">'+expandLabel+'</span><span class="review-collapse">Show less</span></summary>'+
        (review?'<p class="review-text">'+esc(review)+'</p>':'')+
        '<div class="review-images">'+shots.map((path,i)=>'<a href="'+esc(path)+'" target="_blank" rel="noopener"><img src="'+esc(path)+'" alt="Screenshot '+(i+1)+' of '+esc(g.title)+'" loading="lazy"></a>').join('')+'</div></details>':'';
      return gameCard(g,'<h3>'+esc(r.title)+'</h3><div class="library-meta">'+stars(r)+hours+'</div>'+preview+
        '<div class="actions">'+(editable?button('edit-review',r.id,review||shots.length?'Edit review':'Write review','btn subtle','data-game-id="'+esc(g.id)+'"'):'')+
        details(g)+'</div>','library-card');
    }).join('')+'</div>':empty('No games yet',editable?'Add a game or import your Steam history.':'');
  }
  function stars(r){
    const value=r.score||0;
    return '<div class="star-rating" role="group" aria-label="'+esc(r.title)+' personal rating">'+
      Array.from({length:5},(_,i)=>{
        const fill=Math.max(0,Math.min(1,value-i))*100;
        return '<span class="star" style="--fill:'+fill+'%"><span aria-hidden="true">★</span>'+
          (editable?[.5,1].map((part)=>{const n=i+part;return '<button type="button" class="star-hit '+(part===.5?'left':'right')+'" data-action="rating-score" data-id="'+esc(r.id)+'" data-value="'+n+'" aria-label="'+n+' out of 5 stars" aria-pressed="'+(value===n)+'" title="'+n+' stars"></button>';}).join(''):'')+'</span>';
      }).join('')+'<span class="star-value">'+(value?value+' / 5':'Unrated')+'</span>'+
      (editable&&value?button('clear-score',r.id,'Clear','text-button'):'')+'</div>';
  }
  let reviewDraft=null;
  function reviewGallery(){
    const gallery=el('review-gallery');
    if(!gallery||!reviewDraft)return;
    gallery.innerHTML=reviewDraft.shots.map((path,i)=>'<div><img src="'+esc(path)+'" alt="Attached screenshot">'+
      button('remove-shot',String(i),'Remove','btn subtle')+'</div>').join('');
  }
  function reviewDialog(id,gameId){
    const r=state.ratings.find(x=>x.id===id), g=get(gameId);
    if(!g)return;
    reviewDraft={id,gameId,title:r?.title||g.title,shots:[...(r?.screenshots||[])]};
    openDialog('Review · '+g.title,'<form id="review-form">'+
      '<label>Written review<textarea name="review" maxlength="20000" rows="8" placeholder="What did you think of the game?">'+esc(r?.review||'')+'</textarea></label>'+
      '<div id="review-gallery" class="review-images"></div>'+
      '<label>Attach screenshots (optional, up to 6 total)<input name="screenshots" type="file" accept="image/png,image/jpeg,image/webp" multiple '+(!previewServer?'disabled':'')+'></label>'+
      '<p>'+(previewServer?'PNG, JPEG or WebP, up to 8 MB each. Screenshots are included in the next site build.':'Start the local preview with make run to attach screenshots.')+'</p>'+
      '<button class="btn primary" type="submit">Save review</button></form>');
    reviewGallery();
  }
  async function saveReview(form){
    if(!reviewDraft)return;
    const draft=reviewDraft, data=new FormData(form), files=data.getAll('screenshots').filter(f=>f.size>0);
    if(draft.shots.length+files.length>6){toast('Attach up to six screenshots.');return;}
    if(files.some(f=>f.size>8000000||!['image/png','image/jpeg','image/webp'].includes(f.type))){toast('Choose PNG, JPEG or WebP images under 8 MB each.');return;}
    const submit=form.querySelector('[type="submit"]');submit.disabled=true;
    try{
      const added=[];
      for(const file of files){
        const response=await fetch('/api/review-image',{method:'POST',headers:{'X-Game-Chase-Preview':'1','Content-Type':file.type},body:file});
        const result=await response.json();
        if(!response.ok||!/^assets\/reviews\/[a-f0-9]{64}\.(png|jpg|webp)$/.test(result.path||''))throw Error(result.error||'Screenshot upload failed.');
        added.push(result.path);
      }
      const previous=state.ratings.find(r=>r.id===draft.id);
      await commit(S.saveRating(state,{...previous,id:draft.id,gameId:previous?.gameId||(get(draft.gameId)?.ratingId?undefined:draft.gameId),
        title:draft.title,category:previous?.category||'games',score:previous?.score??null,
        review:String(data.get('review')||'').trim(),screenshots:[...draft.shots,...added]}));
      reviewDraft=null;dialog.close();toast(saveBlocked?'Shared save failed. Export a backup from Data & settings before reloading.':'Review saved.');
    }catch(error){toast(error.message||'Could not save review.');submit.disabled=false;}
  }
  function ratingDialog(){
    openDialog('Add a game','<form id="rating-form">'+
      '<label>Game title<input name="title" required maxlength="120" placeholder="Game title"></label>'+
      '<button class="btn primary" type="submit">Add to library</button></form>');
  }
  function render(){
    if(!catalog)return;
    el('mode-label').textContent=editable?(saveBlocked?'Save needs attention':previewServer?'Local editing':'Browser only'):'Read only';
    el('breadcrumb').textContent=labels[page];el('updated').textContent=dateLabel(catalog.updatedAt);el('watch-count').textContent=S.ranked(games,state).filter(g=>g.release!=='upcoming').length;
    document.querySelectorAll('nav a').forEach(a=>a.dataset.page===page?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));
    content.innerHTML=({discover,releases:watchlist,deals,library}[page])();
  }
  const defaultScore=()=>String(catalog.profile.discover?.minScore??'all');
  function navigate(){
    const [route]=location.hash.slice(1).split('/');
    page=route==='watchlist'?'releases':pages.includes(route)?route:'library';
    filters={q:'',genre:'all',sort:'recommended',score:defaultScore()};
    render();window.scrollTo(0,0);
  }
  function openDialog(title,html){el('dialog-title').textContent=title;el('dialog-content').innerHTML=html;if(!dialog.open)dialog.showModal();}
  function showDetails(g){
    openDialog(g.title,art(g)+meta(g)+artNote(g)+(g.artworkSource?'<p>'+link(g.artworkSource,'Artwork source ↗')+'</p>':'')+(g.score?'<p>'+score(g)+' · '+esc(g.score.platform)+' · '+dateLabel(g.score.asOf)+'</p>':'')+(g.pitch?'<p>'+esc(g.pitch)+'</p>':'')+(g.note?'<p>'+esc(g.note)+'</p>':'')+
      (g.steam||page==='releases'||page==='discover'?steamDetails(g):'')+
      (g.releaseSource?'<p>Release: '+esc(g.releaseWindow||'TBA')+' · '+link(g.releaseSource,'Publisher announcement ↗')+'</p>':'')+
      (g.edition?'<hr><h3>Recommended edition</h3><strong>'+esc(g.edition.name)+'</strong><p>'+esc(g.edition.reason)+'</p>'+link(g.edition.url,'Compare editions ↗'):'')+
      (g.deal?'<hr><h3>'+ (S.activeDeal(g.deal,dateKey())?'Recorded offer':'Past offer — verify current price')+'</h3><p>'+esc(g.deal.edition)+' · '+money(g.deal.price,g.deal.currency)+' (regular '+money(g.deal.regular,g.deal.currency)+') · '+dateLabel(g.deal.asOf)+(g.deal.expires?' · Ends '+dateLabel(g.deal.expires):' · No end date known')+'</p>'+link(g.deal.url,'Check price ↗'):'')+
      (g.kind==='played'?'<hr><p>'+esc(g.playedSource||'Played history')+' · '+(g.playtimeLabel?esc(g.playtimeLabel)+' on Steam':Number.isFinite(g.hours)?g.hours+' Steam hours':'Hours not recorded')+'</p>':'')+
      '<hr><div class="actions">'+(g.kind==='played'?(g.ratingId?'':watch(g)):watch(g))+(editable?button('rate',g.id,'Rate game','btn subtle'):'')+video(g)+link(g.storeUrl,'Game page ↗','btn subtle')+'</div>');
  }
  function settings(){openDialog('Data & settings','<h3>Steam play history</h3><p>Import a Steam GetOwnedGames JSON response that includes app names and lifetime playtime. A repository import can also update the shared catalog (see README).</p>'+button('import-steam',null,'Import Steam JSON','btn primary')+'<hr><h3>Your personal selections</h3><p>The make run preview saves changes to the shared site snapshot. Static previews save only in this browser at this exact address. Export a backup to move those changes.</p><div class="actions">'+button('export',null,'Export backup','btn')+button('import-backup',null,'Import backup','btn')+'</div><hr><h3>Catalog refresh</h3><p>Catalog data is maintained separately from your choices. Last refresh: '+dateLabel(catalog.updatedAt)+'. The next build includes your saved local selections. GitHub Pages displays them in read only mode.</p><hr><h3>Hardware notes</h3><p>'+esc((catalog.profile.hardwareNotes||[]).join(' · '))+'</p>');}
  function download(){const blob=new Blob([JSON.stringify(state,null,2)+'\n'],{type:'application/json'}), ref=URL.createObjectURL(blob), a=document.createElement('a');a.href=ref;a.download='game-chase-backup.json';a.click();setTimeout(()=>URL.revokeObjectURL(ref),1000);toast('Backup exported.');}
  document.addEventListener('click',e=>{
    const b=e.target.closest('[data-action]');if(!b||!catalog)return;
    const id=b.dataset.id,g=get(id),action=b.dataset.action;
    if(!editable&&!browsingActions.includes(action))return;
    const wasOpen=dialog.open;
    if(action==='watch'&&g){const upcoming=g.release==='upcoming', was=(upcoming?state.upcoming:state.watched).includes(id);commit(upcoming?S.toggleUpcoming(state,id):S.toggleWatch(state,id));toast(upcoming?(was?'Stopped tracking release.':'Release tracked.'):(was?'Removed from watchlist.':'Added to watchlist.'));if(wasOpen)showDetails(get(id));}
    else if(action==='dismiss'&&g){commit(S.dismiss(state,id));toast('Recommendation dismissed.');}
    else if(action==='restore'){commit({...state,dismissed:[]});toast('Dismissed recommendations restored.');}
    else if(action==='rating-score'||action==='clear-score'){
      const r=state.ratings.find(r=>r.id===id), n=Number(b.dataset.value);
      const game=!r&&id?.startsWith('game-')?get(id.slice(5)):null;
      const targetRating=r||(game?{id,title:game.title,gameId:game.id,category:'games',score:null}:null);
      if(targetRating&&(action==='clear-score'||(n>=.5&&n<=5&&Number.isInteger(n*2)))){
        commit(S.saveRating(state,{...targetRating,score:action==='clear-score'?null:n}));
        const target=[...content.querySelectorAll('[data-action]')].find(x=>x.dataset.id===id&&x.dataset.action===action&&x.dataset.value===b.dataset.value);
        target?.focus();
      }
    }
    else if(action==='edit-review')reviewDialog(id,b.dataset.gameId);
    else if(action==='remove-shot'&&reviewDraft){reviewDraft.shots.splice(Number(id),1);reviewGallery();}
    else if(action==='add-rating')ratingDialog();
    else if(action==='rate'&&g){
      if(!ratingFor(g))commit(S.saveRating(state,{id:'game-'+id,gameId:g.id,title:g.title,category:'games',score:null}));
      if(dialog.open)dialog.close();
      location.hash='library';navigate();
    }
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
    if(!editable){e.preventDefault();return;}
    if(e.target.id==='review-form'){e.preventDefault();saveReview(e.target);return;}
    if(e.target.id==='rating-form'){
      e.preventDefault();const data=new FormData(e.target), title=String(data.get('title')).trim();if(!title)return;
      const id='rating-'+Date.now()+'-'+Math.random().toString(36).slice(2,8);
      const match=games.find(g=>g.title.toLowerCase()===title.toLowerCase());
      if(match&&libraryGames().some(g=>g.id===match.id)){dialog.close();toast('This game is already in your library.');return;}
      commit(S.saveRating(state,{id,title,category:'games',score:null,gameId:match?.id}));
      dialog.close();toast('Game added to library.');return;
    }
    if(e.target.id!=='add-game')return;e.preventDefault();const data=new FormData(e.target),title=String(data.get('title')).trim();if(!title)return;
    const match=games.find(g=>g.title.toLowerCase()===title.toLowerCase());
    if(match){const upcoming=match.release==='upcoming';if(!(upcoming?state.upcoming:state.watched).includes(match.id))commit(upcoming?S.toggleUpcoming(state,match.id):S.toggleWatch(state,match.id));dialog.close();toast(upcoming?'Release tracked.':'This game is on your watchlist.');return;}
    const id='manual-'+Date.now()+'-'+Math.random().toString(36).slice(2,8),storeUrl=String(data.get('storeUrl')||'');
    if(storeUrl&&url(storeUrl)==='#'){toast('Enter a valid HTTPS game URL.');return;}
    const next={...state,custom:[...state.custom,{id,title,release:data.get('release'),storeUrl}]};commit(data.get('release')==='upcoming'?S.toggleUpcoming(next,id):S.toggleWatch(next,id));dialog.close();toast(data.get('release')==='upcoming'?'Release tracked.':'Game added to watchlist.');
  });
  document.addEventListener('input',e=>{const name=e.target.dataset.filter;if(!name)return;filters[name]=e.target.value;const result=el('results');if(page==='discover')el('featured-pick').hidden=hasDiscoverFilter();if(result)result.innerHTML=page==='library'?libraryResults():discoverResults();});
  document.addEventListener('error',e=>{const img=e.target;if(img instanceof HTMLImageElement && img.dataset.localArt){img.hidden=true;return;}if(img instanceof HTMLImageElement && img.dataset.fallbackApp){if(img.src.endsWith('/library_hero.jpg'))img.src='https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/'+img.dataset.fallbackApp+'/header.jpg';else img.hidden=true;}},true);
  if(editable)for(const [input,kind] of [['backup-file','backup'],['steam-file','steam']])el(input).addEventListener('change',async e=>{
    try{const file=e.target.files[0];if(!file)return;const raw=JSON.parse(await file.text());
      if(kind==='backup'){
        if(raw?.version!==1||!Array.isArray(raw.watched)||!Array.isArray(raw.rank)||!Array.isArray(raw.dismissed)||!Array.isArray(raw.imported))throw Error('This is not a Game Chase v1 backup.');
        if(!confirm('Replace your current personal selections with this backup?'))return;
        commit(raw);toast('Backup restored.');
      } else {const imported=S.steamImport(raw);commit({...state,imported:S.merge(state.imported,imported)});toast('Imported '+imported.length+' played Steam games.');}
      dialog.close();
    }catch(err){toast(err.message||'Import failed.');}finally{e.target.value='';}
  });
  window.addEventListener('hashchange',navigate);
  async function boot(){
    try{
      if(window.GAME_CHASE_CATALOG)catalog=window.GAME_CHASE_CATALOG;
      else {const response=await fetch('data/catalog.json');if(!response.ok)throw Error('Could not load catalog');catalog=await response.json();}
      if(catalog.schemaVersion!==1||!Array.isArray(catalog.games))throw Error('Unsupported catalog version');
      const profile=catalog.profile, defaults={watched:profile.defaultWatched||[],upcoming:profile.defaultUpcoming||[],
        dismissed:profile.defaultDismissed||[],ratings:profile.defaultRatings||[]};
      let raw=window.GAME_CHASE_PERSONAL||null, browserSaved=false, serverSaved=false;
      if(editable){
        if(location.protocol==='http:'||location.protocol==='https:'){
          try{
            const response=await fetch('/api/personal',{headers:{'X-Game-Chase-Preview':'1'},cache:'no-store'});
            if(response.ok&&response.headers.get('content-type')?.includes('application/json')){
              const snapshot=await response.json();snapshotTag=response.headers.get('ETag');previewServer=Boolean(snapshotTag);
              if(snapshot){raw=snapshot;serverSaved=true;}
            }
          }catch{}
        }
        if(!serverSaved){
          try{const saved=localStorage.getItem(storageKey);if(saved){raw=JSON.parse(saved);browserSaved=true;}}catch{toast('Saved selections could not be read.');}
        }
      }
      raw=raw||defaults;
      if(!Array.isArray(raw.ratings))raw.ratings=defaults.ratings;
      state=S.normalize(raw);
      if(editable&&browserSaved){
        try{
          if(profile.selectionRevision&&localStorage.getItem(selectionRevisionKey)!==profile.selectionRevision){
            const keep=profile.defaultWatched||[], removed=state.watched.filter(id=>!keep.includes(id));
            state=S.normalize({...state,watched:keep,rank:keep,upcoming:defaults.upcoming,dismissed:[...state.dismissed,...removed,...defaults.dismissed]});
            localStorage.setItem(selectionRevisionKey,profile.selectionRevision);
          }
          if(!localStorage.getItem(releaseRevisionKey)){
            const ensure=catalog.games.some(g=>g.id==='steam-1771300')?['steam-1771300']:[];
            state=S.normalize({...state,watched:[...state.watched,...ensure],upcoming:[...state.upcoming,...defaults.upcoming]});
            localStorage.setItem(releaseRevisionKey,'1');
          }
        }catch{}
      }
      state=S.prepareRatings(S.partitionUpcoming(state,[...catalog.games,...state.custom]),profile);
      games=S.merge([...catalog.games,...state.custom],state.imported);
      if(editable&&browserSaved){
        try{localStorage.setItem(storageKey,JSON.stringify(state));}catch{}
        if(previewServer)persistSnapshot();
      }
      navigate();
      if(previewServer){
        window.setInterval(refreshSnapshot,15000);
        window.addEventListener('focus',refreshSnapshot);
        document.addEventListener('visibilitychange',refreshSnapshot);
      }
    }catch(err){content.innerHTML=empty('Catalog could not load','Run make run and open the local HTTP address, or reload the deployed site.');console.error(err);}
  }
  boot();
})();
