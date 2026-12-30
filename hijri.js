// Islamic date on Home, worked out on the phone (Umm al-Qura).
// The owner matches the local moon sighting by editing hijri.json: "adjust" is -1, 0 or 1.
(() => {
  const head = document.querySelector('#home-view .home-head');
  if (!head) return;
  const MONTHS = ['Muharram', 'Safar', 'Rabi al-Awwal', 'Rabi al-Thani', 'Jumada al-Awwal', 'Jumada al-Thani',
    'Rajab', 'Sha’ban', 'Ramadan', 'Shawwal', 'Dhu al-Qadah', 'Dhu al-Hijjah'];
  const KEY = 'qsHijriAdjust', ONLINE = 'https://qeelson.github.io/Quran-Video-Studio/hijri.json';
  const format = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { day: 'numeric', month: 'numeric', year: 'numeric' });
  // A phone without this calendar would show an ordinary date, so show nothing instead.
  // Without the calendar we cannot tell the month, so the Ramadan tile stays available.
  if (format.resolvedOptions().calendar !== 'islamic-umalqura') { document.body.classList.add('is-ramadan'); return; }

  const card = document.createElement('div');
  card.id = 'hijri-date';
  card.innerHTML = '<b></b><span></span>';
  head.insertBefore(card, head.lastElementChild);

  const valid = n => (n === -1 || n === 1 ? n : 0);
  let adjust = 0;
  try { adjust = valid(Number(localStorage.getItem(KEY))); } catch (_) {}
  function draw() {
    const date = new Date();
    date.setHours(12, 0, 0, 0);
    date.setDate(date.getDate() + adjust);
    const part = type => format.formatToParts(date).find(p => p.type === type)?.value || '';
    document.body.classList.toggle('is-ramadan', part('month') === '9');
    card.querySelector('b').textContent = part('day') + ' ' + MONTHS[Number(part('month')) - 1];
    card.querySelector('span').textContent = part('year').replace(/\D/g, '') + ' AH';
  }
  async function refresh() {
    draw();
    try {
      const url = window.Capacitor?.isNativePlatform?.() ? ONLINE : './hijri.json';
      const reply = await fetch(url + '?t=' + Date.now(), { cache: 'no-store' });
      if (!reply.ok) return;
      adjust = valid((await reply.json()).adjust);
      try { localStorage.setItem(KEY, String(adjust)); } catch (_) {}
      draw();
    } catch (_) {} // offline: keep the last saved value
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
  refresh();
})();
