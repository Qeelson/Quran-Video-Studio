/* Qibla: direction from true north, a steadied compass, and a check against the sun. */
window.QuranQibla = (() => {
  const KAABA = { lat: 21.422487, lon: 39.826206 };
  const rad = d => d * Math.PI / 180, deg = r => r * 180 / Math.PI;
  const wrap = a => ((a % 360) + 360) % 360;
  function bearing(lat, lon) {
    const p = rad(lat), k = rad(KAABA.lat), d = rad(KAABA.lon - lon);
    return wrap(deg(Math.atan2(Math.sin(d), Math.cos(p) * Math.tan(k) - Math.sin(p) * Math.cos(d))));
  }
  function distance(lat, lon) {
    const a = Math.sin(rad(KAABA.lat - lat) / 2) ** 2 + Math.cos(rad(lat)) * Math.cos(rad(KAABA.lat)) * Math.sin(rad(KAABA.lon - lon) / 2) ** 2;
    return 12742 * Math.asin(Math.sqrt(a));
  }
  // Where the sun is, after the NOAA solar calculator: azimuth from true north and height.
  function sun(date, lat, lon) {
    const t = (date.getTime() / 86400000 + 2440587.5 - 2451545) / 36525;
    const mean = wrap(280.46646 + t * (36000.76983 + t * 0.0003032));
    const anomaly = rad(357.52911 + t * (35999.05029 - 0.0001537 * t));
    const centre = Math.sin(anomaly) * (1.914602 - t * 0.004817) + Math.sin(2 * anomaly) * 0.019993 + Math.sin(3 * anomaly) * 0.000289;
    const omega = rad(125.04 - 1934.136 * t);
    const longitude = rad(mean + centre - 0.00569 - 0.00478 * Math.sin(omega));
    const tilt = rad(23.439291 - 0.0130042 * t + 0.00256 * Math.cos(omega));
    const declination = Math.asin(Math.sin(tilt) * Math.sin(longitude));
    const ascension = deg(Math.atan2(Math.cos(tilt) * Math.sin(longitude), Math.cos(longitude)));
    const equation = ((mean - 0.0057183 - ascension + 540) % 360 - 180) * 4;
    const minutes = date.getUTCHours() * 60 + date.getUTCMinutes() + date.getUTCSeconds() / 60;
    const hour = rad(wrap((minutes + equation + 4 * lon) / 4) - 180), p = rad(lat);
    const altitude = Math.asin(Math.sin(p) * Math.sin(declination) + Math.cos(p) * Math.cos(declination) * Math.cos(hour));
    const azimuth = wrap(deg(Math.atan2(Math.sin(hour), Math.cos(hour) * Math.sin(p) - Math.tan(declination) * Math.cos(p))) + 180);
    return { azimuth, altitude: deg(altitude) };
  }
  // The minute today when facing the sun (or your own shadow) is facing the Qibla.
  function sunChecks(lat, lon, day = new Date()) {
    const target = bearing(lat, lon), start = new Date(day.getFullYear(), day.getMonth(), day.getDate()), found = [];
    for (const [face, aim] of [['sun', target], ['shadow', wrap(target + 180)]]) {
      let best = null;
      for (let m = 0; m < 1440; m++) {
        const when = new Date(start.getTime() + m * 60000), at = sun(when, lat, lon);
        if (at.altitude < 8 || at.altitude > 75) continue;
        const off = Math.abs(((at.azimuth - aim + 540) % 360) - 180);
        if (off < 1.5 && (!best || off < best.off)) best = { face, when, off };
      }
      if (best) found.push(best);
    }
    return found.sort((a, b) => a.when - b.when);
  }

  const $ = s => document.querySelector(s);
  const native = () => window.Capacitor?.isNativePlatform?.() && window.Capacitor.Plugins?.QiblaSensor;
  let target = null, shown = null, turn = 0, aligned = false, running = false, listener = null, webHandler = null;

  function markup() {
    const ticks = Array.from({ length: 72 }, (_, i) => '<i style="transform:rotate(' + i * 5 + 'deg)"></i>').join('');
    return '<div class="qb-wrap" id="qb-wrap"><div class="qb-pointer" aria-hidden="true"></div><div class="qb-dial"><div class="qb-turn" id="qb-turn">' + ticks +
      '<b class="qb-n">N</b><b class="qb-e">E</b><b class="qb-s">S</b><b class="qb-w">W</b>' +
      '<div class="qb-mark hidden" id="qb-mark"><span aria-label="Kaaba"></span></div></div><div class="qb-level" title="Level"><span id="qb-bubble"></span></div></div>' +
      '<p class="qb-say" id="qb-say">Tap the button to start.</p></div>' +
      '<div class="qb-facts"><p><small>Qibla</small><b id="qb-bearing">—</b></p><p><small>Phone faces</small><b id="qb-heading">—</b></p><p><small>Distance to Makkah</small><b id="qb-distance">—</b></p></div>' +
      '<button type="button" class="primary" id="s3-find-qibla">Find the Qibla</button>' +
      '<p class="s3-status" id="s3-qibla-status" aria-live="polite">Hold your phone flat, away from metal and magnets.</p>' +
      '<div class="qb-sun hidden" id="qb-sun"></div>';
  }
  function say(message, error) {
    const node = $('#s3-qibla-status');
    if (node) { node.textContent = message; node.dataset.error = String(!!error); }
  }
  function show(heading, pitch, roll, warning) {
    if (!running || !$('#qb-turn')) return;
    // Ease towards each new reading, taking the short way round.
    const step = shown === null ? heading : ((heading - shown + 540) % 360) - 180;
    const next = shown === null ? heading : wrap(shown + step * 0.25);
    turn -= shown === null ? heading + turn : ((next - shown + 540) % 360) - 180;
    shown = next;
    $('#qb-turn').style.transform = 'rotate(' + turn + 'deg)';
    $('#qb-heading').textContent = Math.round(shown) % 360 + '°';
    const flat = Math.abs(pitch) < 12 && Math.abs(roll) < 12;
    const limit = v => Math.max(-14, Math.min(14, v));
    $('#qb-bubble').style.transform = 'translate(' + limit(-roll) + 'px,' + limit(pitch) + 'px)';
    const off = ((target - shown + 540) % 360) - 180;
    const now = !warning && flat && Math.abs(off) <= (aligned ? 6 : 3);
    if (now && !aligned) navigator.vibrate?.(180);
    aligned = now;
    $('#qb-wrap').classList.toggle('qb-on', now);
    $('#qb-say').textContent = !flat ? 'Lay your phone flat.' : warning ? warning : now ? 'You are facing the Qibla.' : 'Turn ' + (off > 0 ? 'right ' : 'left ') + Math.round(Math.abs(off)) + '°';
  }
  function sunCard(lat, lon) {
    const card = $('#qb-sun'), clock = d => d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    const list = sunChecks(lat, lon);
    card.classList.remove('hidden');
    card.innerHTML = '<h4>Check with the sun</h4>' + (list.length ? list.map(item => '<p>At <b>' + clock(item.when) + '</b> today, ' +
      (item.face === 'sun' ? '<b>face the sun</b>: you are facing the Qibla.' : 'stand with the sun behind you: <b>your shadow</b> points to the Qibla.') + '</p>').join('') +
      '<small>Never look straight at the sun. No compass is needed.</small>' : '<p>The sun does not line up with the Qibla here today. Try again another day.</p>');
  }
  function stop() {
    running = false; aligned = false;
    listener?.remove?.(); listener = null;
    native()?.stop?.().catch(() => {});
    if (webHandler) window.removeEventListener('deviceorientationabsolute', webHandler, true);
    if (webHandler) window.removeEventListener('deviceorientation', webHandler, true);
    webHandler = null;
  }
  async function start(getPlace) {
    stop();
    say('Finding your location…');
    let position;
    try { position = await getPlace(); } catch (error) { say('Could not get your location: ' + error.message, true); return; }
    const lat = position.coords.latitude, lon = position.coords.longitude;
    target = bearing(lat, lon); shown = null; turn = 0; running = true;
    $('#qb-bearing').textContent = Math.round(target) + '°';
    $('#qb-distance').textContent = Math.round(distance(lat, lon)).toLocaleString() + ' km';
    const mark = $('#qb-mark'); mark.classList.remove('hidden'); mark.style.transform = 'rotate(' + target + 'deg)';
    sunCard(lat, lon);
    try {
      const plugin = native();
      if (plugin) {
        listener = await plugin.addListener('heading', e => show(e.heading, e.pitch, e.roll,
          e.disturbed ? 'Metal or a magnet is nearby. Move away from it.' : e.accuracy < 2 ? 'Move your phone in a figure of 8 to calibrate.' : ''));
        await plugin.start({ lat, lon });
        say('Corrected to true north for your location.');
      } else {
        if (typeof DeviceOrientationEvent === 'undefined') throw new Error('This device has no compass.');
        if (DeviceOrientationEvent.requestPermission && await DeviceOrientationEvent.requestPermission() !== 'granted') throw new Error('Compass permission was not granted.');
        let got = false;
        webHandler = event => {
          const value = Number.isFinite(event.webkitCompassHeading) ? event.webkitCompassHeading :
            event.absolute && Number.isFinite(event.alpha) ? wrap(360 - event.alpha + (screen.orientation?.angle || 0)) : null;
          if (value !== null) { got = true; show(value, event.beta || 0, event.gamma || 0, ''); }
        };
        window.addEventListener('deviceorientationabsolute', webHandler, true);
        window.addEventListener('deviceorientation', webHandler, true);
        setTimeout(() => { if (running && !got) say('No compass reading here. Use the sun check below, or the app on your phone.', true); }, 3000);
        say('The website compass is less exact than the app. Confirm it with the sun below.');
      }
    } catch (error) { stop(); say((error.message || 'The compass is not available') + ' Use the sun check below.', true); }
  }
  // Leaving the screen switches the compass off.
  setInterval(() => { if (running && !$('#qb-wrap')?.offsetParent) stop(); }, 1500);
  return { markup, start, stop, bearing, distance, sun, sunChecks };
})();
