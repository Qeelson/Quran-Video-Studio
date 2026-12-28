/* Plays a few ayahs where you are (Home, Hifz) without opening the Listen screen. */
window.AyahPlayer = (() => {
  'use strict';
  const FALLBACK = 'abu-bakr-shatri';
  const audio = new Audio();
  // A tiny silent clip, played during the tap so phones allow the sound that follows.
  const SILENCE = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA=';
  let run = 0, done = null;
  function stop() {
    run++;
    audio.pause();
    const finish = done; done = null; finish?.();
  }
  function reciterFor(textEdition) {
    let saved = '';
    try { saved = JSON.parse(localStorage.getItem('quranStudioProfile') || '{}').reciter || ''; } catch (_) {}
    const fits = id => id && (!textEdition || QuranData.textEditionForReciter(id) === textEdition);
    if (fits(saved)) return saved;
    if (fits(FALLBACK)) return FALLBACK;
    throw new Error('Choose a reciter for this riwayah in Listen first, then play again.');
  }
  // One ayah from one address; resolves when it ends.
  function playUrl(url, item, mine) {
    return new Promise((resolve, reject) => {
      const end = item.segmentEndMs ? item.segmentEndMs / 1000 : 0;
      const clean = () => { audio.onended = audio.onerror = audio.ontimeupdate = audio.onpause = audio.onloadedmetadata = null; };
      const finish = () => { clean(); resolve(); };
      const fail = () => { clean(); reject(new Error('Could not play this recitation. Check your internet connection.')); };
      audio.onended = finish;
      audio.onerror = fail;
      audio.onpause = () => { if (mine !== run) finish(); };
      if (end) audio.ontimeupdate = () => { if (audio.currentTime >= end) { audio.pause(); finish(); } };
      audio.src = url;
      if (item.segmentStartMs) audio.onloadedmetadata = () => { audio.currentTime = item.segmentStartMs / 1000; };
      audio.play().catch(fail);
    });
  }
  /* verses: [{surah, ayah}] from one Surah. times: how often to play the whole list, 0 = until stopped. */
  async function play(verses, { times = 1, gap = false, textEdition = '', onStatus = () => {}, onStop = () => {} } = {}) {
    stop();
    const mine = run;
    done = onStop;
    document.dispatchEvent(new CustomEvent('quran:inline-play'));
    audio.src = SILENCE; audio.play().catch(() => {});
    try {
      onStatus('Loading recitation…');
      const reciter = reciterFor(textEdition);
      const data = await QuranData.recitation(verses[0].surah, reciter);
      if (mine !== run) return;
      const list = verses.map(v => {
        const found = data.ayahs.find(a => Number(a.numberInSurah) === Number(v.ayah));
        if (!found) throw new Error('This reciter has no audio for that ayah.');
        return found;
      });
      for (let turn = 1; !times || turn <= times; turn++) {
        for (let i = 0; i < list.length; i++) {
          if (mine !== run) return;
          onStatus('Playing ' + verses[i].surah + ':' + verses[i].ayah + (times === 1 ? '' : ' · time ' + turn + (times ? ' of ' + times : '')));
          const urls = [list[i].audioUrl, ...(list[i].audioSecondary || [])];
          for (let u = 0; u < urls.length; u++) {
            try { await playUrl(urls[u], list[i], mine); break; }
            catch (error) { if (mine !== run) return; if (u === urls.length - 1) throw error; }
          }
          if (gap && mine === run) {
            // Quiet time about as long as the ayah, for the listener to recite it.
            const length = list[i].segmentEndMs ? (list[i].segmentEndMs - (list[i].segmentStartMs || 0)) / 1000 : audio.duration;
            onStatus('Your turn: recite it now…');
            await new Promise(resolve => setTimeout(resolve, Math.min(60, Math.max(2, length || 5) * 1.15) * 1000));
          }
        }
      }
      if (mine === run) { onStatus('Finished.'); stop(); }
    } catch (error) {
      if (mine !== run) return;
      onStatus(error.message); stop();
    }
  }
  document.addEventListener('viewchange', stop);
  return { play, stop, get playing() { return !!done; } };
})();
