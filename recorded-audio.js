/* Plays the person's own recording of a dua or azkar. The video creators use the same saved files. */
window.RecordedAudio = (() => {
  const player = new Audio();
  let url = null, request = 0, report = () => {};
  function release() { player.pause(); player.removeAttribute('src'); if (url) URL.revokeObjectURL(url); url = null; }
  function stop() { request++; release(); report('Playback stopped.', false); report = () => {}; }
  async function start(blob, onStatus) {
    release(); url = URL.createObjectURL(blob); player.src = url; report = onStatus;
    try { await player.play(); onStatus('Playing your recording.', true); }
    catch (error) { onStatus(error.name === 'NotAllowedError' ? 'Recording ready. Tap Play again.' : 'This audio file could not be played. Try an MP3 or M4A file.', false); }
  }
  player.onended = () => report('Playback finished.', false);
  function choose(creator, itemId, onStatus) {
    const input = document.createElement('input');
    input.type = 'file'; input.accept = 'audio/*';
    input.onchange = async () => {
      const file = input.files[0]; if (!file) return;
      const mine = ++request;
      try { await QuranLocalStore.put({ id: creator + '-audio-' + itemId, kind: 'creator-audio', creator, itemId, name: file.name, type: file.type, updatedAt: Date.now(), blob: file }); }
      catch (error) { onStatus('Could not save the recording on this device.', false); return; }
      if (mine === request) start(file, onStatus);
    };
    input.click();
  }
  // Play the saved recording, or ask for one when there is none yet.
  async function play(creator, itemId, onStatus) {
    stop(); const mine = request;
    let record;
    try { record = await QuranLocalStore.get(creator + '-audio-' + itemId); }
    catch (error) { onStatus('Could not open saved recordings on this device.', false); return; }
    if (mine !== request) return;
    if (record?.blob) return start(record.blob, onStatus);
    onStatus('No recording yet. Choose an audio file for this one.', false);
    choose(creator, itemId, onStatus);
  }
  return { play, stop, choose };
})();
