// A served copy of the published build stays read only even on localhost.
const node=typeof require==='function';
const loadScript=node?path=>require('../'+path):load;
loadScript('tests/app.test.js');
loadScript('site/state.js');

document.body.dataset={};
location.protocol='http:';
location.search='?view=preview';
globalThis.GAME_CHASE_PERSONAL={
  ratingScale:5,
  watched:GAME_CHASE_CATALOG.profile.defaultWatched,
  ratings:GAME_CHASE_CATALOG.profile.defaultRatings,
};
let previewAccesses=0;
globalThis.fetch=()=>{previewAccesses++;throw Error('Unexpected fetch');};
globalThis.localStorage={
  getItem(){previewAccesses++;throw Error('Unexpected storage read');},
  setItem(){previewAccesses++;throw Error('Unexpected storage write');},
};
loadScript('site/app.js');

const t=appTest;
const assertBrowsingOnly=()=>{
  const actions=[...t.html().matchAll(/data-action="([^"]+)"/g)].map(match=>match[1]);
  t.assert(actions.every(action=>action==='details'),'published content exposes only details actions');
};
t.assert(document.getElementById('mode-label').textContent==='Read only','published mode renders');
assertBrowsingOnly();
t.click('watch','three');
t.go('releases');
t.assert(t.html().includes('Game One')&&!t.html().includes('Game Three'),'synthetic watch action is ignored');
assertBrowsingOnly();
t.go('library');
t.assert(t.html().includes('A good game.')&&t.html().includes('4.5 / 5'),'saved review and rating render');
assertBrowsingOnly();
t.click('edit-review','r4');
t.assert(!document.getElementById('dialog').open,'review editor does not open');
t.click('details','four');
t.assert(document.getElementById('dialog').open,'game details open');
t.assert(!document.getElementById('dialog-content').innerHTML.includes('data-action='),'game details expose no edit actions');
t.go('deals');
assertBrowsingOnly();
t.assert(previewAccesses===0,'published build uses the bundled snapshot');
if(node)console.log('Read-only publication tests passed.');else print('Read-only publication tests passed.');
