// Every dropdown opens in the app's own style instead of the phone's plain list.
// The <select> stays in place and keeps working: picking sets its value and fires input and change.
(() => {
  let sheet = null, opener = null;
  const searchable = text => text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f\u064b-\u065f]/g, '');
  const titleOf = select => (select.labels?.[0] && [...select.labels[0].childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join('').trim())
    || select.getAttribute('aria-label') || select.closest('.field-group')?.querySelector('label, h3, h4')?.textContent.trim() || 'Choose one';
  function close() {
    if (!sheet) return;
    sheet.remove(); sheet = null;
    opener?.focus({ preventScroll: true }); opener = null;
  }
  // Every reciter list is laid out like the Listen page: A to Z, search on the left, riwayah on the right.
  function reciterList(select, list) {
    const listed = window.QuranData?.availableReciters, tools = window.QuranReciters;
    if (!/reciter/.test(select.id) || !listed || !tools?.riwayah) return;
    const rows = [...list.children], known = [];
    rows.forEach(row => {
      const item = listed.find(r => r.id === row.dataset.value);
      if (!item) return;
      const about = tools.describe(item), name = document.createElement('b'), detail = document.createElement('small');
      name.textContent = about.name; detail.textContent = about.recitation;
      row.textContent = ''; row.append(name, detail); row.classList.add('ui-reciter');
      row.dataset.riwayah = tools.riwayah(item); row.dataset.search = item.name + ' ' + (item.arabicName || '');
      known.push([about.name, row]);
    });
    known.sort((a, b) => a[0].localeCompare(b[0])).forEach(([, row]) => list.append(row));
    const search = sheet.querySelector('.ui-sheet-search');
    if (!search) return;
    const bar = document.createElement('div'), button = document.createElement('button'), menu = document.createElement('div');
    bar.className = 'ui-reciter-tools'; button.type = 'button'; button.textContent = 'All riwayat';
    menu.className = 'ui-sheet-list'; menu.hidden = true;
    search.before(bar); bar.append(search, button); list.after(menu);
    let chosen = '';
    const filter = () => {
      const q = searchable(search.value.trim());
      list.querySelectorAll('button').forEach(row => {
        row.hidden = (!!chosen && row.dataset.riwayah !== chosen) || (!!q && !searchable(row.dataset.search || row.textContent).includes(q));
      });
    };
    const show = open => { menu.hidden = !open; list.hidden = open; };
    ['', ...[...new Set(known.map(([, row]) => row.dataset.riwayah))].sort()].forEach(name => {
      const row = document.createElement('button');
      row.type = 'button'; row.textContent = name || 'All riwayat';
      row.onclick = () => { chosen = name; button.textContent = name ? name.split(' an ')[0] : 'All riwayat'; show(false); filter(); list.scrollTop = 0; };
      menu.append(row);
    });
    button.onclick = () => show(menu.hidden);
    search.oninput = () => { show(false); filter(); };
  }
  function open(select) {
    close(); opener = select;
    sheet = document.createElement('div');
    sheet.className = 'ui-sheet';
    sheet.innerHTML = '<div class="ui-sheet-box" role="dialog" aria-modal="true"><div class="ui-sheet-head"><b></b><button type="button" class="ui-sheet-close" aria-label="Close">✕</button></div>' +
      (select.options.length > 12 ? '<input type="search" class="ui-sheet-search" placeholder="Search…" aria-label="Search the list">' : '') +
      '<div class="ui-sheet-list" role="listbox"></div></div>';
    sheet.querySelector('b').textContent = titleOf(select);
    const list = sheet.querySelector('.ui-sheet-list');
    [...select.options].forEach(option => {
      if (option.hidden) return;
      const row = document.createElement('button');
      row.type = 'button'; row.setAttribute('role', 'option'); row.disabled = option.disabled;
      row.setAttribute('aria-selected', String(option.selected));
      row.textContent = option.dataset.full || option.textContent; row.dataset.value = option.value;
      row.onclick = () => {
        const changed = select.value !== option.value;
        select.value = option.value;
        close();
        if (changed) { select.dispatchEvent(new Event('input', { bubbles: true })); select.dispatchEvent(new Event('change', { bubbles: true })); }
      };
      list.append(row);
    });
    const search = sheet.querySelector('input');
    if (search) search.oninput = () => {
      const q = searchable(search.value.trim());
      list.querySelectorAll('button').forEach(row => { row.hidden = !!q && !searchable(row.textContent).includes(q); });
    };
    reciterList(select, list);
    sheet.querySelector('.ui-sheet-close').onclick = close;
    sheet.addEventListener('click', e => { if (e.target === sheet) close(); });
    // Inside an open dialog the list must belong to it, or it would sit underneath.
    (select.closest('dialog[open]') || document.body).append(sheet);
    const chosen = list.querySelector('[aria-selected="true"]');
    if (chosen) { list.scrollTop = chosen.offsetTop - list.clientHeight / 2; chosen.focus({ preventScroll: true }); }
  }
  const target = e => { const s = e.target.closest?.('select'); return s && !s.multiple && !s.disabled ? s : null; };
  document.addEventListener('mousedown', e => { const s = target(e); if (s) e.preventDefault(); }, true);
  document.addEventListener('click', e => { const s = target(e); if (s) { e.preventDefault(); open(s); } }, true);
  document.addEventListener('keydown', e => {
    if (sheet && e.key === 'Escape') { e.preventDefault(); close(); return; }
    const s = target(e);
    if (s && ['Enter', ' ', 'ArrowDown', 'ArrowUp'].includes(e.key)) { e.preventDefault(); open(s); }
  }, true);
  window.addEventListener('popstate', close);
})();

// A pop-up opens without a ring around its first button. The ring still shows when moving with a keyboard.
(() => {
  const show = window.HTMLDialogElement?.prototype.showModal;
  if (!show) return;
  HTMLDialogElement.prototype.showModal = function () {
    this.tabIndex = -1; this.autofocus = true;
    show.call(this);
    this.focus({ preventScroll: true });
  };
})();

// Setting a time opens our own sheet instead of the phone's clock.
(() => {
  let sheet = null;
  const h12 = new Intl.DateTimeFormat([], { hour: 'numeric' }).resolvedOptions().hour12 !== false;
  const two = n => String(n).padStart(2, '0');
  const close = () => { sheet?.remove(); sheet = null; };
  function open(input) {
    close();
    let [hour, minute] = (input.value || '06:00').split(':').map(Number);
    sheet = document.createElement('div');
    sheet.className = 'ui-sheet time-sheet';
    sheet.innerHTML = '<div class="ui-sheet-box" role="dialog" aria-modal="true" aria-label="Set time"><div class="ui-sheet-head"><b></b><button type="button" class="ui-sheet-close" aria-label="Close">✕</button></div>' +
      '<div class="time-columns"></div><button type="button" class="primary time-set">Set time</button></div>';
    const title = sheet.querySelector('b'), columns = sheet.querySelector('.time-columns');
    const show = () => { title.textContent = h12 ? (hour % 12 || 12) + ':' + two(minute) + (hour < 12 ? ' AM' : ' PM') : two(hour) + ':' + two(minute); };
    const column = (name, items, chosen, pick) => {
      const list = document.createElement('div');
      list.setAttribute('role', 'listbox'); list.setAttribute('aria-label', name);
      items.forEach(([value, text]) => {
        const b = document.createElement('button');
        b.type = 'button'; b.textContent = text; b.setAttribute('role', 'option');
        b.setAttribute('aria-selected', String(value === chosen));
        b.onclick = () => { list.querySelectorAll('button').forEach(x => x.setAttribute('aria-selected', String(x === b))); pick(value); show(); };
        list.append(b);
      });
      columns.append(list);
    };
    const range = (n, value, text) => Array.from({ length: n }, (_, i) => [value(i), text(i)]);
    column('Hour', h12 ? range(12, i => i + 1, i => String(i + 1)) : range(24, i => i, two), h12 ? hour % 12 || 12 : hour,
      v => { hour = h12 ? v % 12 + (hour < 12 ? 0 : 12) : v; });
    column('Minute', range(60, i => i, two), minute, v => { minute = v; });
    if (h12) column('AM or PM', [[0, 'AM'], [12, 'PM']], hour < 12 ? 0 : 12, v => { hour = hour % 12 + v; });
    show();
    sheet.querySelector('.ui-sheet-close').onclick = close;
    sheet.addEventListener('click', e => { if (e.target === sheet) close(); });
    sheet.querySelector('.time-set').onclick = () => {
      input.value = two(hour) + ':' + two(minute);
      close();
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
    };
    (input.closest('dialog[open]') || document.body).append(sheet);
    sheet.querySelectorAll('.time-columns > div').forEach(list => {
      const chosen = list.querySelector('[aria-selected="true"]');
      if (chosen) list.scrollTop = chosen.offsetTop - list.offsetTop - list.clientHeight / 2 + chosen.offsetHeight / 2;
    });
  }
  const target = e => { const t = e.target.closest?.('input[type="time"]'); return t && !t.disabled ? t : null; };
  // A read-only field never brings up the phone's clock.
  ['pointerdown', 'touchstart', 'focusin'].forEach(type => document.addEventListener(type, e => { const t = target(e); if (t) t.readOnly = true; }, true));
  document.addEventListener('click', e => { const t = target(e); if (t) { e.preventDefault(); t.readOnly = true; t.blur(); open(t); } }, true);
  document.addEventListener('keydown', e => {
    if (sheet && e.key === 'Escape') { e.preventDefault(); close(); return; }
    const t = target(e);
    if (t && ['Enter', ' '].includes(e.key)) { e.preventDefault(); open(t); }
  }, true);
  // Back, or closing the window underneath, takes the sheet with it.
  window.addEventListener('popstate', close);
  document.addEventListener('close', close, true);
})();
