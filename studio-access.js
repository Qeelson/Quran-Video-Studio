// Studio is for people the owner lets in; everything else in the app is free.
// The owner signs "this device, until this day" with a private key that never leaves their phone.
// The app holds only the matching public key, so nobody else can make codes.
(() => {
  // The owner's public key. Safe to publish: it can check codes but cannot make them.
  const OWNER_KEY = 'BKouc4a8tY-A5GHB4yTAJ0KSvDZtDErgyOyXHEEtvl3zRV8tK5wQZDoGsbZ5gWiPtA9M9hHRHpzWMqSP6WG0cKQ';
  const CONTACT = '2348066826663';
  const BLOCKED_URL = 'https://qeelson.github.io/Quran-Video-Studio/blocked.json';
  const LOCKED_VIEWS = ['studio', 'quranvideo', 'azkarstudio', 'duastudio', 'editor', 'projects', 'settings'];
  const DAY = 86400000, $ = selector => document.querySelector(selector);
  const read = key => { try { return localStorage.getItem('qsAccess.' + key) || ''; } catch (e) { return ''; } };
  const write = (key, value) => { try { localStorage.setItem('qsAccess.' + key, value); } catch (e) { console.warn(e); } };
  const toBase64 = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const fromBase64 = text => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  const bytes = text => new TextEncoder().encode(text);
  const CURVE = { name: 'ECDSA', namedCurve: 'P-256' }, SIGN = { name: 'ECDSA', hash: 'SHA-256' };

  function deviceId() {
    let id = read('device');
    if (!id) {
      const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
      id = [...crypto.getRandomValues(new Uint8Array(12))].map((n, i) => (i && i % 4 === 0 ? '-' : '') + letters[n % 32]).join('');
      write('device', id);
    }
    return id;
  }
  // The latest day this phone has seen, so winding the clock back does not add time.
  function today() {
    const day = Math.max(Math.floor(Date.now() / DAY), Number(read('seen')) || 0);
    write('seen', day);
    return day;
  }
  const dateOf = day => new Date(day * DAY).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });

  async function readCode(code) {
    const [body, signature] = String(code).replace(/\s/g, '').split('.');
    if (!body || !signature) return null;
    try {
      const key = await crypto.subtle.importKey('raw', fromBase64(OWNER_KEY), CURVE, false, ['verify']);
      if (!await crypto.subtle.verify(SIGN, key, fromBase64(signature), bytes(body))) return null;
      return JSON.parse(new TextDecoder().decode(fromBase64(body)));
    } catch (e) { return null; }
  }
  const ownerKeyFile = () => { try { return JSON.parse(read('owner') || 'null'); } catch (e) { return null; } };
  const isOwner = () => ownerKeyFile()?.publicKey === OWNER_KEY;
  const blocked = () => { try { return JSON.parse(read('blocked') || '[]').includes(deviceId()); } catch (e) { return false; } };

  async function state() {
    if (!OWNER_KEY || isOwner()) return { open: true };
    if (blocked()) return { open: false, message: 'Studio access for this phone has been cancelled.' };
    const access = await readCode(read('code'));
    if (!access || access.d !== deviceId()) return { open: false, message: 'Studio is available by invitation. The rest of the app is free.' };
    if (access.e && today() > access.e) return { open: false, message: 'Your Studio access ended on ' + dateOf(access.e) + '. Your saved work is still on this phone.' };
    return { open: true, expires: access.e };
  }

  /* ---------- lock screen ---------- */
  let turn = 0;
  async function guard() {
    const mine = ++turn, view = document.body.dataset.view, wanted = LOCKED_VIEWS.includes(view);
    const now = wanted ? await state() : { open: true };
    if (mine !== turn) return;
    let lock = $('#studio-lock');
    $('#studio-reminder')?.remove();
    if (now.open) {
      lock?.remove();
      const left = now.expires ? now.expires - today() : null;
      if (wanted && left !== null && left <= 3) {
        const note = Object.assign(document.createElement('p'), { id: 'studio-reminder', className: 'studio-reminder',
          textContent: left === 0 ? 'Studio access ends today.' : 'Studio access ends in ' + left + (left === 1 ? ' day.' : ' days.') });
        $('.main')?.prepend(note);
      }
      return;
    }
    if (!lock) {
      lock = document.createElement('div');
      lock.id = 'studio-lock';
      lock.innerHTML = '<div class="studio-lock-box"><h3>Studio is locked</h3><p data-lock="message"></p>' +
        '<p>Your Device ID</p><code data-lock="device"></code>' +
        '<a class="primary" data-lock="send" target="_blank" rel="noopener">Send my ID on WhatsApp</a>' +
        '<button type="button" class="secondary" data-lock="copy">Copy my ID</button>' +
        '<label>Access code<textarea rows="3" data-lock="code" placeholder="Paste the code you received"></textarea></label>' +
        '<button type="button" class="primary" data-lock="open">Unlock Studio</button>' +
        '<p role="status" data-lock="status"></p><button type="button" class="secondary" data-go="home">← Home</button></div>';
      document.body.append(lock);
      const part = name => lock.querySelector('[data-lock="' + name + '"]');
      part('device').textContent = deviceId();
      part('send').href = 'https://wa.me/' + CONTACT + '?text=' + encodeURIComponent('Assalamu alaikum. Please give me Studio access. My Device ID is ' + deviceId());
      part('copy').onclick = () => navigator.clipboard.writeText(deviceId()).then(() => { part('status').textContent = 'ID copied.'; }, () => { part('status').textContent = 'Press and hold the ID to copy it.'; });
      part('open').onclick = async () => {
        const code = part('code').value.trim(), access = await readCode(code);
        const problem = !access ? 'This code is not valid. Copy the whole message and try again.'
          : access.d !== deviceId() ? 'This code was made for a different phone.'
          : access.e && today() > access.e ? 'This code has expired.' : '';
        if (problem) { part('status').textContent = problem; return; }
        write('code', code);
        guard();
      };
    }
    lock.querySelector('[data-lock="message"]').textContent = now.message;
  }

  /* ---------- owner: Code maker ---------- */
  async function lockingKey(password, salt) {
    const base = await crypto.subtle.importKey('raw', bytes(password), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 250000, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }
  async function createOwnerKey(password) {
    const pair = await crypto.subtle.generateKey(CURVE, true, ['sign', 'verify']);
    const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
    const secret = await crypto.subtle.exportKey('pkcs8', pair.privateKey);
    const sealed = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await lockingKey(password, salt), secret);
    write('owner', JSON.stringify({ publicKey: toBase64(await crypto.subtle.exportKey('raw', pair.publicKey)), salt: toBase64(salt), iv: toBase64(iv), sealed: toBase64(sealed) }));
  }
  async function signingKey(password) {
    const file = ownerKeyFile();
    const secret = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromBase64(file.iv) }, await lockingKey(password, fromBase64(file.salt)), fromBase64(file.sealed));
    return crypto.subtle.importKey('pkcs8', secret, CURVE, false, ['sign']);
  }
  async function makeCode(password, device, days) {
    const body = toBase64(bytes(JSON.stringify({ d: device, e: days ? today() + days : 0 })));
    return body + '.' + toBase64(await crypto.subtle.sign(SIGN, await signingKey(password), bytes(body)));
  }

  function openMaker(open) {
    const box = $('#code-maker-dialog'); if (!box) return;
    if (open && !box.open) box.showModal();
    if (!open && box.open) box.close();
    $('#code-maker-toggle').setAttribute('aria-expanded', String(box.open));
  }
  function codeMaker(show) {
    let card = $('#code-maker');
    if (!card) {
      if (!show && !ownerKeyFile()) return;
      card = document.createElement('div');
      card.id = 'code-maker'; card.className = 'code-maker';
      const box = document.createElement('dialog');
      box.id = 'code-maker-dialog'; box.className = 'sleep-timer-dialog tile-dialog'; box.setAttribute('aria-label', 'Code maker');
      box.innerHTML = '<div class="sleep-timer-panel"><button type="button" class="tile-close" aria-label="Close">✕</button></div>';
      box.firstChild.append(card);
      box.querySelector('.tile-close').onclick = () => openMaker(false);
      box.addEventListener('click', e => { if (e.target === box) openMaker(false); });
      const toggle = document.createElement('button');
      toggle.type = 'button'; toggle.id = 'code-maker-toggle';
      toggle.innerHTML = '<svg aria-hidden="true"><use href="#i-key"/></svg><span><b>Code maker</b><small>Studio access</small></span>';
      toggle.setAttribute('aria-expanded', 'false');
      toggle.onclick = () => openMaker(true);
      box.addEventListener('close', () => toggle.setAttribute('aria-expanded', 'false'));
      const settings = $('#profile-view .quick-grid [data-go="appsettings"]');
      settings.after(toggle);
      settings.parentElement.after(box);
    }
    const file = ownerKeyFile();
    card.innerHTML = '<h3>Code maker</h3>' + (file
      ? '<label>Device ID<input type="text" data-own="device" autocapitalize="characters" placeholder="XXXX-XXXX-XXXX"></label>' +
        '<label>Access length<select data-own="days"><option value="7">7 days</option><option value="30" selected>1 month</option><option value="365">1 year</option><option value="0">Lifetime</option></select></label>' +
        '<label>Owner password<input type="password" data-own="password"></label>' +
        '<button type="button" class="primary" data-own="make">Create code</button>' +
        '<textarea rows="3" readonly data-own="result" placeholder="The code appears here"></textarea>' +
        '<button type="button" class="secondary" data-own="copy">Copy code</button>' +
        '<button type="button" class="secondary" data-own="public">Copy public key</button>' +
        '<button type="button" class="secondary" data-own="backup">Copy backup</button>'
      : '<p>Create your owner key once, or restore it from a backup.</p>' +
        '<label>Owner password (at least 8 characters)<input type="password" data-own="password"></label>' +
        '<button type="button" class="primary" data-own="create">Create owner key</button>' +
        '<label>Or paste your backup<textarea rows="3" data-own="restore"></textarea></label>' +
        '<button type="button" class="secondary" data-own="use">Restore backup</button>') +
      '<p role="status" data-own="status"></p>';
    const part = name => card.querySelector('[data-own="' + name + '"]');
    const say = text => { part('status').textContent = text; };
    const copy = (text, done) => navigator.clipboard.writeText(text).then(() => say(done), () => { const box = part('result'); box.value = text; box.select(); say('Press and hold the text box to copy.'); });
    if (!file) {
      part('create').onclick = async () => {
        if (part('password').value.length < 8) return say('Use at least 8 characters.');
        await createOwnerKey(part('password').value);
        codeMaker(); 
        card.querySelector('[data-own="status"]').textContent = 'Key created. Copy the backup and keep it safe, then copy the public key and send it to be added to the app.';
      };
      part('use').onclick = () => {
        try {
          const restored = JSON.parse(part('restore').value);
          if (!restored.publicKey || !restored.sealed) throw new Error();
          write('owner', JSON.stringify(restored)); codeMaker(); guard();
        } catch (e) { say('That backup could not be read.'); }
      };
      return;
    }
    part('make').onclick = async () => {
      const device = part('device').value.trim().toUpperCase();
      if (!/^[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/.test(device)) return say('Check the Device ID: it looks like XXXX-XXXX-XXXX.');
      try { part('result').value = await makeCode(part('password').value, device, Number(part('days').value)); say('Code ready. Send it to them.'); }
      catch (e) { say('Wrong owner password.'); }
    };
    part('copy').onclick = () => part('result').value ? copy(part('result').value, 'Code copied.') : say('Create a code first.');
    part('public').onclick = () => copy(file.publicKey, 'Public key copied.');
    part('backup').onclick = () => copy(JSON.stringify(file), 'Backup copied. Save it somewhere only you can reach.');
  }

  // The owner's way in before a key exists: tap the page title seven times on the Profile page.
  let taps = 0, last = 0;
  document.addEventListener('click', event => {
    if (!event.target.closest('#page-title') || document.body.dataset.view !== 'profile') return;
    taps = Date.now() - last < 1500 ? taps + 1 : 1; last = Date.now();
    if (taps === 7) { codeMaker(true); openMaker(true); }
  });

  new MutationObserver(() => { guard(); if (document.body.dataset.view === 'profile') codeMaker(); else openMaker(false); })
    .observe(document.body, { attributes: true, attributeFilter: ['data-view'] });
  guard();
  // Cancelled devices are listed in blocked.json on the website.
  fetch(BLOCKED_URL, { cache: 'no-store' }).then(r => r.ok ? r.json() : null).then(data => {
    if (!Array.isArray(data?.blocked)) return;
    write('blocked', JSON.stringify(data.blocked)); guard();
  }).catch(() => {});
})();
