// Zakat: what is due, the yearly date, what has been paid, and Zakat al-Fitr. All of it stays on this device.
(function () {
  const view = document.querySelector('#zakat-view');
  if (!view) return;
  const KEY = 'quranStudioZakat', YEAR = 354;
  const read = () => { try { return { currency: 'NGN', basis: 'silver', records: [], ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch (_) { return { currency: 'NGN', basis: 'silver', records: [] }; } };
  let data = read();
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(data)); return true; } catch (_) { return false; } };
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = v => Math.max(0, Number(v) || 0);
  const money = (n, currency = data.currency) => { try { return new Intl.NumberFormat('en', { style: 'currency', currency, currencyDisplay: 'narrowSymbol', maximumFractionDigits: 2 }).format(n); } catch (_) { return currency + ' ' + n.toLocaleString('en', { maximumFractionDigits: 2 }); } };
  const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const day = s => new Date(s + 'T12:00:00');
  const nice = s => day(s).toLocaleDateString('en', { day: 'numeric', month: 'short', year: 'numeric' });
  const hijri = s => { try { return new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { day: 'numeric', month: 'long', year: 'numeric' }).format(day(s)); } catch (_) { return ''; } };

  const field = (name, label, help) => '<label>' + label + '<input type="number" name="' + name + '" min="0" step="any" inputmode="decimal" placeholder="0">' + (help ? '<small>' + help + '</small>' : '') + '</label>';
  view.innerHTML =
    '<div class="panel"><form id="zakat-form">' +
    '<label>Currency<select name="currency">' + [['NGN', 'Naira (₦)'], ['USD', 'US dollar ($)'], ['GBP', 'Pound (£)'], ['EUR', 'Euro (€)'], ['SAR', 'Saudi riyal'], ['AED', 'UAE dirham'], ['GHS', 'Ghana cedi'], ['XOF', 'CFA franc']].map(c => '<option value="' + c[0] + '">' + c[1] + '</option>').join('') + '</select></label>' +
    '<h3>What you have</h3>' +
    field('cash', 'Cash and bank savings', 'Money at home, in the bank and in mobile wallets.') +
    field('gold', 'Gold you own (grams)', 'Scholars differ about jewellery that is worn. Ask a scholar.') +
    field('goldPrice', 'Gold price per gram') + field('silver', 'Silver you own (grams)') + field('silverPrice', 'Silver price per gram') +
    '<p class="hint" id="zakat-price-date"></p>' +
    field('shares', 'Shares and investments', 'For shares you trade, use today’s value. For shares you hold long term, scholars differ on how much counts.') +
    field('crypto', 'Crypto', 'Today’s value.') +
    field('pension', 'Pension and other savings', 'Scholars differ about money you cannot take out yet.') +
    field('goods', 'Business stock (selling value)', 'Goods you mean to sell. Not the shop, tools or furniture.') +
    field('business', 'Business cash') +
    '<h3>What others owe you</h3>' + field('owed', 'Money you expect to get back', 'Leave out money you do not expect to receive.') +
    '<h3>What you owe</h3>' + field('debts', 'Debts and bills you must pay now', 'For long loans, scholars differ; many count only what is due soon. Do not count interest or future expenses.') +
    '<p class="hint">Leave out your home, your car and the things you use every day. Farm crops and livestock have their own rules: ask a scholar.</p>' +
    '<label>Measure the nisab by<select name="basis"><option value="silver">Silver (595 g)</option><option value="gold">Gold (85 g)</option></select></label>' +
    '</form><div id="zakat-result" aria-live="polite"></div>' +
    '<div class="zakat-actions"><button type="button" class="primary" id="zakat-keep" disabled>Keep this year’s result</button><button type="button" class="secondary" id="zakat-share" disabled>Share</button></div>' +
    '<p class="hint" id="zakat-status" role="status"></p>' +
    '<p class="hint">Zakat is due on wealth above the nisab held for a full lunar year. This is a guide; ask a scholar about your own case.</p></div>' +
    '<div class="panel"><h3>My zakat date</h3><label class="zakat-date">The date your zakat is due each year<input type="date" id="zakat-date"></label><p class="hint" id="zakat-date-note"></p><label class="zakat-check"><input type="checkbox" id="zakat-remind"> Remind me on that day (Android app)</label></div>' +
    '<div class="panel"><h3>Payment record</h3><div id="zakat-records"></div></div>' +
    '<details class="panel"><summary>Who can receive zakat</summary><p>The Quran names eight groups (At-Tawbah 9:60):</p><ol><li>The poor</li><li>The needy</li><li>Those appointed to collect and share it</li><li>Those whose hearts are to be brought closer</li><li>Freeing people from bondage</li><li>People in debt</li><li>In the cause of Allah</li><li>The stranded traveller</li></ol></details>' +
    '<details class="panel"><summary>Zakat al-Fitr</summary><p>Given at the end of Ramadan, before the Eid prayer, for yourself and those you support: about one sa‘ (roughly 2.5 to 3 kg) of staple food each. Scholars differ on giving money instead.</p><form id="fitr-form">' + field('people', 'Number of people') + field('cost', 'Cost of the food for one person') + '</form><p id="fitr-result" aria-live="polite"></p></details>';

  const $ = s => view.querySelector(s);
  const form = $('#zakat-form'), out = $('#zakat-result'), fitr = $('#fitr-form');
  const el = name => form.elements[name];
  let result = null;

  function calculate() {
    const v = name => num(el(name).value);
    const basis = data.basis, grams = basis === 'gold' ? 85 : 595, price = v(basis + 'Price');
    const have = v('cash') + v('gold') * v('goldPrice') + v('silver') * v('silverPrice') + v('shares') + v('crypto') + v('pension') + v('goods') + v('business') + v('owed');
    const total = have - v('debts');
    const missing = ['gold', 'silver'].find(m => v(m) && !v(m + 'Price'));
    result = null;
    if (!price) out.innerHTML = '<p>Enter today’s ' + basis + ' price per gram to see the result.</p>';
    else if (missing) out.innerHTML = '<p>Enter the price for the ' + missing + ' you have.</p>';
    else {
      const nisab = grams * price, zakat = total >= nisab ? total * 0.025 : 0;
      result = { total: Math.max(0, total), nisab, zakat, currency: data.currency, basis };
      out.innerHTML = '<small>' + (zakat ? 'Zakat due (2.5%)' : 'No Zakat due') + '</small><strong>' + money(zakat) + '</strong><p>You have ' + money(have) + ', you owe ' + money(v('debts')) + ', leaving ' + money(result.total) + '.<br>Nisab (' + grams + ' g of ' + basis + '): ' + money(nisab) + '.</p>';
    }
    $('#zakat-keep').disabled = !(result && result.zakat);
    $('#zakat-share').disabled = !result;
  }
  const priceNote = () => { $('#zakat-price-date').textContent = data.priceDate ? 'Prices last typed on ' + nice(data.priceDate) + '. Check they are still right.' : ''; };

  form.addEventListener('submit', e => e.preventDefault());
  form.addEventListener('input', event => {
    const name = event.target.name;
    if (name === 'currency') { data.currency = el('currency').value; data.goldPrice = data.silverPrice = data.priceDate = ''; el('goldPrice').value = el('silverPrice').value = ''; save(); priceNote(); renderRecords(); fitrShow(); }
    if (name === 'basis') { data.basis = el('basis').value; save(); }
    if (name === 'goldPrice' || name === 'silverPrice') { data[name] = event.target.value; data.priceDate = iso(new Date()); save(); priceNote(); }
    $('#zakat-status').textContent = '';
    calculate();
  });

  /* The yearly date */
  function dateNote() {
    const d = data.date;
    if (!d) { $('#zakat-date-note').textContent = 'Use the day your savings first reached the nisab, or the date you pay every year.'; return; }
    const left = Math.round((day(d) - day(iso(new Date()))) / 86400000);
    $('#zakat-date-note').textContent = (hijri(d) ? hijri(d) + ' · ' : '') + (left > 0 ? left + (left === 1 ? ' day left' : ' days left') : left === 0 ? 'Due today' : 'This date has passed');
  }
  async function remind(ask) {
    if (!window.Capacitor?.Plugins?.LocalNotifications) { if (data.remind) $('#zakat-date-note').textContent += ' · Reminders need the Android app.'; return; }
    try { if (await window.QuranNotify?.sync(ask) === 'denied') $('#zakat-date-note').textContent += ' · Allow notifications to be reminded.'; } catch (_) {}
  }
  function setDate(value) { data.date = value; $('#zakat-date').value = value; save(); dateNote(); remind(false); }
  $('#zakat-date').addEventListener('change', e => setDate(e.target.value));
  $('#zakat-remind').addEventListener('change', e => { data.remind = e.target.checked; save(); dateNote(); remind(data.remind); });

  /* What was due and what has been paid */
  const paid = r => r.payments.reduce((sum, p) => sum + p.amount, 0);
  function renderRecords() {
    $('#zakat-records').innerHTML = data.records.length ? data.records.map((r, i) => {
      const left = Math.max(0, Math.round((r.due - paid(r)) * 100) / 100);
      return '<article class="zakat-record" data-i="' + i + '"><b>' + nice(r.date) + '</b><p>Due ' + money(r.due, r.currency) + ' · paid ' + money(paid(r), r.currency) + ' · ' + (left ? 'left ' + money(left, r.currency) : 'fully paid ✓') + '</p>' +
        r.payments.map(p => '<small>' + nice(p.date) + ': ' + money(p.amount, r.currency) + (p.to ? ' to ' + esc(p.to) : '') + '</small>').join('') +
        '<form><input name="amount" type="number" min="0" step="any" inputmode="decimal" placeholder="Amount paid" aria-label="Amount paid"><input name="to" maxlength="60" placeholder="To whom (optional)" aria-label="To whom"><button class="secondary" type="submit">Add payment</button></form>' +
        '<button type="button" class="secondary" data-delete>Delete this record</button></article>';
    }).join('') : '<p class="hint">Keep a result above, then note each payment here.</p>';
  }
  $('#zakat-records').addEventListener('submit', e => {
    e.preventDefault();
    const record = data.records[Number(e.target.closest('[data-i]').dataset.i)], amount = num(e.target.elements.amount.value);
    if (!amount) return;
    record.payments.push({ amount, to: e.target.elements.to.value.trim(), date: iso(new Date()) });
    save(); renderRecords();
  });
  $('#zakat-records').addEventListener('click', async e => {
    if (!e.target.closest('[data-delete]')) return;
    const record = data.records[Number(e.target.closest('[data-i]').dataset.i)];
    if (!await window.QuranAsk('Delete this zakat record?', nice(record.date) + ' and its payments', 'Delete')) return;
    data.records = data.records.filter(r => r !== record); save(); renderRecords();
  });
  $('#zakat-keep').addEventListener('click', () => {
    if (!result?.zakat) return;
    const today = iso(new Date()), old = data.records.find(r => r.date === today);
    // A second tap on the same day corrects that day’s figure and keeps its payments.
    if (old) Object.assign(old, { due: result.zakat, currency: result.currency });
    else data.records.unshift({ date: today, due: result.zakat, currency: result.currency, payments: [] });
    if (!save()) { $('#zakat-status').textContent = 'Could not save on this device.'; return; }
    if (!data.date || data.date <= today) { const next = day(data.date || today); while (iso(next) <= today) next.setDate(next.getDate() + YEAR); setDate(iso(next)); }
    renderRecords();
    $('#zakat-status').textContent = 'Saved in your payment record. Next zakat date: ' + nice(data.date) + '.';
  });
  $('#zakat-share').addEventListener('click', async () => {
    if (!result) return;
    const text = 'My zakat calculation\nWealth after debts: ' + money(result.total) + '\nNisab (' + result.basis + '): ' + money(result.nisab) + '\nZakat due: ' + money(result.zakat) + '\n— Quran Video Studio';
    try {
      if (window.Capacitor?.Plugins?.Share) await window.Capacitor.Plugins.Share.share({ text });
      else if (navigator.share) await navigator.share({ text });
      else { await navigator.clipboard.writeText(text); $('#zakat-status').textContent = 'Copied.'; }
    } catch (_) {}
  });

  /* Zakat al-Fitr */
  function fitrShow() {
    const total = Math.floor(num(fitr.elements.people.value)) * num(fitr.elements.cost.value);
    $('#fitr-result').textContent = total ? 'Zakat al-Fitr: ' + money(total) : '';
  }
  fitr.addEventListener('submit', e => e.preventDefault());
  fitr.addEventListener('input', fitrShow);

  function fill() {
    data = read();
    for (const name of ['currency', 'basis']) el(name).value = data[name];
    el('goldPrice').value = data.goldPrice || ''; el('silverPrice').value = data.silverPrice || '';
    $('#zakat-date').value = data.date || ''; $('#zakat-remind').checked = !!data.remind;
    priceNote(); dateNote(); renderRecords(); calculate();
  }
  fill();
  document.addEventListener('viewchange', e => { if (e.detail === 'zakat') fill(); });
  window.QuranZakat = {
    // For the reminder: 9 in the morning on the zakat date.
    notice() {
      const saved = read(); if (!saved.remind || !saved.date) return null;
      const at = day(saved.date); at.setHours(9, 0, 0, 0);
      return at > new Date() ? { id: 73105, title: 'Zakat date', body: 'Today is your zakat date. Open to work out what is due.', go: 'zakat', schedule: { at } } : null;
    }
  };
})();
