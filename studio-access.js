// Studio is for people the owner lets in; everything else in the app is free.
// The owner signs "this device, until this day" with a private key that never leaves their phone.
// The app holds only the matching public key, so nobody else can make codes.
(() => {
  // The owner's public key. Safe to publish: it can check codes but cannot make them.
  const OWNER_KEY = 'BKouc4a8tY-A5GHB4yTAJ0KSvDZtDErgyOyXHEEtvl3zRV8tK5wQZDoGsbZ5gWiPtA9M9hHRHpzWMqSP6WG0cKQ';
  const CONTACT = '2348066826663';
  // Shown on the locked screen once the owner gives the wording, for example the price and how to pay.
  const PRICE_NOTE = '';
  const DURATIONS = { 7: '7 days', 30: '1 month', 365: '1 year', 0: 'Lifetime' };
  const BLOCKED_URL = 'https://qeelson.github.io/Quran-Video-Studio/blocked.json';
  const LOCKED_VIEWS = ['studio', 'media', 'quranvideo', 'azkarstudio', 'hadithstudio', 'duastudio', 'editor', 'projects', 'settings'];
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

  const element = (tag, props = {}, ...children) => { const node = Object.assign(document.createElement(tag), props); node.append(...children); return node; };
  const durationOptions = chosen => Object.entries(DURATIONS).sort((a, b) => (a[0] === '0') - (b[0] === '0') || a[0] - b[0])
    .map(([days, label]) => '<option value="' + days + '"' + (Number(days) === chosen ? ' selected' : '') + '>' + label + '</option>').join('');
  const whatsApp = (number, text) => 'https://wa.me/' + number + '?text=' + encodeURIComponent(text);
  const userName = () => { try { return String(JSON.parse(localStorage.getItem('quranStudioProfile') || '{}').name || '').trim(); } catch (e) { return ''; } };
  // The message the person only has to send.
  function request(days, renewing) {
    const name = userName();
    return 'Assalamu alaikum.' + (name ? ' My name is ' + name + '.' : '') + ' Please ' + (renewing ? 'renew my' : 'give me') +
      ' Studio access for ' + DURATIONS[days] + '. My Device ID is ' + deviceId();
  }
  // Finds the code inside whatever was copied, such as the whole WhatsApp message.
  const findCode = text => /[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{40,}/.exec(text)?.[0] || String(text).trim();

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
      if (wanted && left !== null && left <= 5) {
        const note = Object.assign(document.createElement('p'), { id: 'studio-reminder', className: 'studio-reminder',
          textContent: left === 0 ? 'Studio access ends today.' : 'Studio access ends in ' + left + (left === 1 ? ' day.' : ' days.') });
        note.append(' ', element('a', { href: whatsApp(CONTACT, request(30, true)), target: '_blank', rel: 'noopener', textContent: 'Renew on WhatsApp' }));
        $('.main')?.prepend(note);
      }
      return;
    }
    if (!lock) {
      lock = document.createElement('div');
      lock.id = 'studio-lock';
      lock.innerHTML = '<div class="studio-lock-box"><h3>Studio is locked</h3><p data-lock="message"></p>' +
        '<p>Your Device ID</p><code data-lock="device"></code>' +
        (PRICE_NOTE ? '<p data-lock="price"></p>' : '') +
        '<label>How long do you need?<select data-lock="days">' + durationOptions(30) + '</select></label>' +
        '<a class="primary whatsapp-button" data-lock="send" target="_blank" rel="noopener"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 11.5a8.5 8.5 0 0 1-12.6 7.4L3 21l2.1-5.2A8.5 8.5 0 1 1 21 11.5Z"/></svg>Request code on WhatsApp</a>' +
        '<button type="button" class="secondary" data-lock="copy">Copy my ID</button>' +
        '<button type="button" class="secondary" data-lock="paste">Paste code</button>' +
        '<label>Access code<textarea rows="3" data-lock="code" placeholder="Copy the whole message you received, then tap Paste code"></textarea></label>' +
        '<button type="button" class="primary" data-lock="open">Unlock Studio</button>' +
        '<p role="status" data-lock="status"></p><button type="button" class="secondary" data-go="home">← Home</button></div>';
      document.body.append(lock);
      const part = name => lock.querySelector('[data-lock="' + name + '"]');
      part('device').textContent = deviceId();
      if (PRICE_NOTE) part('price').textContent = PRICE_NOTE;
      // Written again at the moment of tapping, so a name added a moment ago is included.
      const address = () => { part('send').href = whatsApp(CONTACT, request(Number(part('days').value), !!read('code'))); };
      part('days').onchange = part('send').onclick = address;
      address();
      part('paste').onclick = async () => {
        try {
          part('code').value = findCode(await navigator.clipboard.readText());
          part('open').click();
        } catch (e) { part('code').focus(); part('status').textContent = 'Press and hold the box, choose Paste, then tap Unlock Studio.'; }
      };
      part('copy').onclick = () => navigator.clipboard.writeText(deviceId()).then(() => { part('status').textContent = 'ID copied.'; }, () => { part('status').textContent = 'Press and hold the ID to copy it.'; });
      part('open').onclick = async () => {
        const code = findCode(part('code').value), access = await readCode(code);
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
  async function makeCode(password, device, expires) {
    const body = toBase64(bytes(JSON.stringify({ d: device, e: expires })));
    return body + '.' + toBase64(await crypto.subtle.sign(SIGN, await signingKey(password), bytes(body)));
  }

  /* ---------- owner: the access list ---------- */
  const people = () => { try { const list = JSON.parse(read('people') || '[]'); return Array.isArray(list) ? list : []; } catch (e) { return []; } };
  const keep = list => write('people', JSON.stringify(list));
  // A local number such as 0803… is written the international way WhatsApp needs.
  const phoneNumber = text => String(text || '').replace(/\D/g, '').replace(/^0(?=\d{10}$)/, '234');
  const codeMessage = person => 'Assalamu alaikum' + (person.name ? ' ' + person.name : '') + '. Here is your Studio access code' +
    (person.expires ? ', good until ' + dateOf(person.expires) : '') + '. Copy this whole message, open Studio and tap Paste code.\n\n' + person.code;
  const standing = person => {
    if (!person.expires) return ['active', 'Lifetime'];
    const left = person.expires - today();
    if (left < 0) return ['expired', 'Ended ' + dateOf(person.expires)];
    if (left <= 7) return ['soon', left === 0 ? 'Ends today' : left + (left === 1 ? ' day left' : ' days left')];
    return ['active', 'Until ' + dateOf(person.expires)];
  };

  function accessList(box, say, copy, renew) {
    let query = '', opened = '';
    const search = element('input', { type: 'search', placeholder: 'Search name or ID…', ariaLabel: 'Search access list' });
    const summary = element('p', { className: 'access-summary' }), rows = element('div', { className: 'access-rows' });
    const button = (label, run) => element('button', { type: 'button', className: 'secondary', textContent: label, onclick: run });
    const change = (device, edit) => { keep(people().map(p => p.device === device ? { ...p, ...edit } : p)); draw(); };
    function details(person) {
      const send = person.phone ? element('a', { className: 'secondary', href: whatsApp(person.phone, codeMessage(person)), target: '_blank', rel: 'noopener', textContent: 'Send on WhatsApp' }) : '';
      const name = element('input', { type: 'text', value: person.name, ariaLabel: 'Name' });
      const phone = element('input', { type: 'tel', value: person.phone || '', placeholder: 'WhatsApp number', ariaLabel: 'WhatsApp number' });
      return element('div', { className: 'access-details' },
        element('small', { textContent: 'Device ID ' + person.device + ' · code made ' + dateOf(person.made) }),
        name, phone,
        button('Save changes', () => { change(person.device, { name: name.value.trim(), phone: phoneNumber(phone.value) }); say('Saved.'); }),
        send,
        button('Copy code', () => copy(codeMessage(person), 'Code message copied.')),
        button('Renew', () => renew(person)),
        button('Cancel access', () => {
          copy('"' + person.device + '"', 'Device ID copied. Add it inside the [ ] of blocked.json (commas between IDs), then save.');
          window.open('https://github.com/Qeelson/Quran-Video-Studio/edit/main/blocked.json', '_blank', 'noopener');
        }),
        button('Remove from list', async () => {
          if (!await QuranAsk('Remove ' + (person.name || person.device) + ' from your list?', 'This does not stop their code working.', 'Remove')) return;
          keep(people().filter(p => p.device !== person.device)); draw();
        }));
    }
    function draw() {
      const list = people(), order = { soon: 0, active: 1, expired: 2 };
      const soon = list.filter(p => standing(p)[0] === 'soon').length;
      summary.textContent = 'Access list (' + list.length + ')' + (soon ? ' · ' + soon + ' ending this week' : '');
      const shown = list.filter(p => (p.name + ' ' + p.device).toLowerCase().includes(query))
        .sort((a, b) => order[standing(a)[0]] - order[standing(b)[0]] || a.name.localeCompare(b.name));
      rows.replaceChildren(...shown.map(person => {
        const [kind, text] = standing(person);
        const head = element('button', { type: 'button', className: 'access-person', onclick: () => { opened = opened === person.device ? '' : person.device; draw(); } },
          element('b', { textContent: person.name || person.device }), element('span', { className: 'access-' + kind, textContent: text }));
        head.setAttribute('aria-expanded', String(opened === person.device));
        return element('div', {}, head, ...(opened === person.device ? [details(person)] : []));
      }));
      if (!shown.length) rows.append(element('small', { textContent: list.length ? 'No one matches.' : 'People you make codes for appear here.' }));
    }
    search.oninput = () => { query = search.value.trim().toLowerCase(); draw(); };
    box.append(summary, search, rows);
    draw();
    return draw;
  }

  function openMaker(open) {
    const box = $('#code-maker-dialog'); if (!box) return;
    if (open && !box.open) box.showModal();
    if (!open && box.open) box.close();
    $('#code-maker-toggle').setAttribute('aria-expanded', String(box.open));
  }
  // Extra subtitle styles for the owner's own phone.
  function ownerStyles() {
    const owner = isOwner();
    document.body.classList.toggle('is-owner', owner);
    // Classic is for the code maker; everyone else starts on Minimal.
    const mine = ['classic', 'cinematic'];
    ['#pref-style', '#azkar-video-style', '#hv-style'].forEach(id => {
      const list = $(id);
      if (!list) return;
      for (const value of mine) {
        const option = list.querySelector('[value="' + value + '"]');
        if (option) option.hidden = option.disabled = !owner;
      }
      if (!owner && mine.includes(list.value)) { list.value = 'minimal'; list.dispatchEvent(new Event('change', { bubbles: true })); }
    });
    if (!owner && mine.includes($('.style-choice.selected')?.dataset.style)) $('.style-choice[data-style="minimal"]')?.click();
    const select = $('#pref-style');
    if (!owner || !select || select.querySelector('[value="glass"]')) return;
    [['glass', 'Glass'], ['spotlight', 'Spotlight'], ['lower', 'Lower Third']].forEach(([value, text]) => select.add(new Option(text, value)));
    // Yours first, then the ones everyone has.
    ['lower', 'spotlight', 'glass', 'cinematic', 'classic'].forEach(value => { const option = select.querySelector('[value="' + value + '"]'); if (option) select.prepend(option); });
    try { const saved = JSON.parse(localStorage.getItem('quranStudioPreferences') || '{}').style; if (saved) select.value = saved; } catch (e) {}
  }
  function codeMaker(show) {
    ownerStyles();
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
      const projects = $('#profile-view .quick-grid [data-go="projects"]');
      projects.after(toggle);
      projects.parentElement.after(box);
    }
    const file = ownerKeyFile();
    card.innerHTML = '<h3>Code maker</h3>' + (file
      ? '<label>Paste their WhatsApp message (optional)<textarea rows="2" data-own="message"></textarea></label>' +
        '<label>Device ID<input type="text" data-own="device" autocapitalize="characters" placeholder="XXXX-XXXX-XXXX"></label>' +
        '<label>Name<input type="text" data-own="name" placeholder="Who is it for?"></label>' +
        '<label>Their WhatsApp number (optional)<input type="tel" data-own="phone" placeholder="0803 000 0000"></label>' +
        '<label>Access length<select data-own="days">' + durationOptions(30) + '</select></label>' +
        '<label>Owner password<input type="password" data-own="password"></label>' +
        '<button type="button" class="primary" data-own="make">Create code</button>' +
        '<textarea rows="3" readonly data-own="result" placeholder="The code appears here"></textarea>' +
        '<a class="primary whatsapp-button" data-own="send" target="_blank" rel="noopener" hidden>Send code on WhatsApp</a>' +
        '<button type="button" class="secondary" data-own="copy">Copy code</button>' +
        '<button type="button" class="secondary" data-own="public">Copy public key</button>' +
        '<button type="button" class="secondary" data-own="backup">Copy backup</button>'
      : '<p>Create your owner key once, or restore it from a backup.</p>' +
        '<label>Owner password (at least 8 characters)<input type="password" data-own="password"></label>' +
        '<button type="button" class="primary" data-own="create">Create owner key</button>' +
        '<label>Or paste your backup<textarea rows="3" data-own="restore"></textarea></label>' +
        '<button type="button" class="secondary" data-own="use">Restore backup</button>') +
      '<p role="status" data-own="status"></p>' + (file ? '<div data-own="list" class="access-list"></div>' : '');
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
    const draw = accessList(part('list'), say, copy, person => {
      part('device').value = person.device; part('name').value = person.name; part('phone').value = person.phone || '';
      part('days').value = String(person.days); part('password').focus(); card.scrollIntoView();
      say('Enter your password and tap Create code. Days they still have are kept.');
    });
    part('message').oninput = () => {
      const text = part('message').value;
      const device = /[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}/i.exec(text)?.[0], name = /My name is (.+?)\. Please/i.exec(text)?.[1];
      const length = Object.entries(DURATIONS).find(([, label]) => text.includes('for ' + label));
      if (device) { part('device').value = device.toUpperCase(); const known = people().find(p => p.device === device.toUpperCase()); if (known) { part('name').value = known.name; part('phone').value = known.phone || ''; } }
      if (name) part('name').value = name;
      if (length) part('days').value = length[0];
    };
    part('make').onclick = async () => {
      const device = part('device').value.trim().toUpperCase(), name = part('name').value.trim();
      if (!/^[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/.test(device)) return say('Check the Device ID: it looks like XXXX-XXXX-XXXX.');
      if (!name) return say('Write their name, so you can find them in your list.');
      const days = Number(part('days').value), before = people().find(p => p.device === device);
      // Renewing early adds to the days already there.
      const expires = days ? Math.max(today(), before?.expires || 0) + days : 0;
      try {
        const code = await makeCode(part('password').value, device, expires);
        const person = { device, name, phone: phoneNumber(part('phone').value), days, made: today(), expires, code };
        keep([person, ...people().filter(p => p.device !== device)]);
        part('result').value = code;
        part('send').hidden = !person.phone;
        if (person.phone) part('send').href = whatsApp(person.phone, codeMessage(person));
        draw(); say(name + ' is on your list. Send them the code.');
      } catch (e) { say('Wrong owner password.'); }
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

  ownerStyles();
  new MutationObserver(() => { guard(); ownerStyles(); if (document.body.dataset.view === 'profile') codeMaker(); else openMaker(false); })
    .observe(document.body, { attributes: true, attributeFilter: ['data-view'] });
  guard();
  // Cancelled devices are listed in blocked.json on the website.
  fetch(BLOCKED_URL, { cache: 'no-store' }).then(r => r.ok ? r.json() : null).then(data => {
    if (!Array.isArray(data?.blocked)) return;
    write('blocked', JSON.stringify(data.blocked)); guard();
  }).catch(() => {});
})();
