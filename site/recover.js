(() => {
  'use strict';
  const status = document.getElementById('status');
  const download = document.getElementById('download');
  if (!['localhost','127.0.0.1','[::1]'].includes(location.hostname)) {
    status.textContent = 'Recovery is available on the local preview only.';
    return;
  }
  try {
    const raw = localStorage.getItem('game-chase.state.v1');
    if (!raw) {
      status.textContent = 'No Game Chase browser copy was found at this address.';
      return;
    }
    const data = JSON.parse(raw);
    if (data.version !== 1 || !Array.isArray(data.ratings)) throw Error('Invalid backup');
    const scored = data.ratings.filter(r => typeof r.score === 'number');
    const reviewed = data.ratings.filter(r => typeof r.review === 'string' && r.review.trim());
    status.textContent = scored.length + ' scores and ' + reviewed.length + ' written reviews found in this browser copy.';
    for (const rating of scored) {
      const item = document.createElement('li');
      item.textContent = rating.title + ' · ' + (data.ratingScale === 5 ? rating.score : rating.score / 2) + ' / 5';
      document.getElementById('scores').appendChild(item);
    }
    download.hidden = false;
    download.addEventListener('click', () => {
      const blob = new Blob([raw], {type:'application/json'});
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'game-chase-recovered.json';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
  } catch {
    status.textContent = 'The browser copy could not be read.';
  }
})();
