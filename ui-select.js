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
      row.textContent = option.textContent;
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
