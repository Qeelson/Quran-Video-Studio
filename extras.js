// Search inside the Quran, the 99 Names and the Zakat calculator.
(() => {
  const $ = s => document.querySelector(s);
  const make = (tag, className, text) => { const el = document.createElement(tag); if (className) el.className = className; if (text != null) el.textContent = text; return el; };

  /* ---------- Quran search ---------- */
  const input = $('#surah-search'), list = $('#surah-list'), start = $('#ayah-search'), results = $('#ayah-results');
  const PAGE = 30;
  let quran = null, run = 0;
  const plain = v => String(v || '').normalize('NFKD').toLowerCase()
    .replace(/[\u0610-\u061a\u064b-\u065f\u0670\u0640\u06d6-\u06ed]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
    .replace(/[^a-z0-9\u0621-\u064a]+/g, ' ').trim();

  // Downloaded once, then kept on the device so later searches work without internet.
  async function edition(name) {
    const url = 'https://api.alquran.cloud/v1/quran/' + name;
    let cache = null;
    try { cache = await caches.open('quran-studio-text'); } catch (e) {}
    let response = await cache?.match(url);
    if (!response) {
      response = await fetch(url);
      if (!response.ok) throw new Error('HTTP ' + response.status);
      try { await cache?.put(url, response.clone()); } catch (e) {}
    }
    const surahs = (await response.json()).data?.surahs;
    if (!surahs?.length) throw new Error('empty');
    return surahs;
  }
  async function load() {
    if (quran) return quran;
    const [shown, simple, english] = await Promise.all(['quran-uthmani', 'quran-simple-clean', 'en.sahih'].map(edition));
    quran = shown.flatMap((s, i) => s.ayahs.map((a, j) => ({
      surah: s.number, ayah: a.numberInSurah, name: s.englishName,
      arabic: a.text.replace(/^\uFEFF/, ''), english: english[i].ayahs[j].text,
      find: plain(simple[i].ayahs[j].text) + ' | ' + plain(a.text) + ' | ' + plain(english[i].ayahs[j].text)
    })));
    return quran;
  }
  function reset() {
    run++;
    results.replaceChildren(); results.hidden = true; list.hidden = false;
    start.hidden = plain(input.value).length < 2 || /^\d+$/.test(input.value.trim());
    start.textContent = 'Search ayahs for “' + input.value.trim() + '”';
  }
  async function search() {
    const query = plain(input.value), mine = ++run;
    if (query.length < 2) return;
    start.hidden = true; list.hidden = true; results.hidden = false;
    results.replaceChildren(make('p', 'reader-note', quran ? 'Searching…' : 'Getting the Quran text for search (first time only)…'));
    let all;
    try { all = await load(); } catch (e) {
      if (mine !== run) return;
      results.replaceChildren(make('p', 'reader-note', 'Search needs internet the first time. Check your connection and try again.'));
      start.hidden = false; return;
    }
    if (mine !== run) return;
    const found = all.filter(v => v.find.includes(query));
    let shown = 0;
    const more = make('button', 'secondary ayah-more', 'Show more');
    more.type = 'button';
    const add = () => {
      found.slice(shown, shown + PAGE).forEach(v => {
        const row = make('button', 'ayah-hit');
        row.type = 'button'; row.dataset.surah = v.surah; row.dataset.ayah = v.ayah;
        const arabic = make('span', 'ayah-hit-arabic', v.arabic); arabic.dir = 'rtl'; arabic.lang = 'ar';
        row.append(make('b', null, v.name + ' ' + v.surah + ':' + v.ayah), arabic, make('span', null, v.english));
        results.insertBefore(row, more);
      });
      shown += PAGE;
      more.hidden = shown >= found.length;
    };
    more.onclick = add;
    results.replaceChildren(make('p', 'reader-note', found.length ? found.length + (found.length === 1 ? ' ayah found' : ' ayahs found') : 'No ayah has those words.'), more);
    add();
  }
  input.addEventListener('input', reset);
  input.addEventListener('keydown', e => { if (e.key === 'Enter') { input.blur(); search(); } });
  start.addEventListener('click', search);
  // The Juz and Saved tabs have their own lists, so search steps aside for them.
  document.addEventListener('click', e => {
    const tab = e.target.closest('[data-s1-tab]');
    if (!tab) return;
    reset();
    if (tab.dataset.s1Tab !== 'surah') start.hidden = true;
  });

  /* ---------- 99 Names ---------- */
  const NAMES = `الرَّحْمَٰنُ|Ar-Rahman|The Most Compassionate
الرَّحِيمُ|Ar-Rahim|The Most Merciful
الْمَلِكُ|Al-Malik|The King
الْقُدُّوسُ|Al-Quddus|The Most Holy
السَّلَامُ|As-Salam|The Source of Peace
الْمُؤْمِنُ|Al-Mu'min|The Giver of Security
الْمُهَيْمِنُ|Al-Muhaymin|The Guardian
الْعَزِيزُ|Al-'Aziz|The Almighty
الْجَبَّارُ|Al-Jabbar|The Compeller
الْمُتَكَبِّرُ|Al-Mutakabbir|The Supreme in Greatness
الْخَالِقُ|Al-Khaliq|The Creator
الْبَارِئُ|Al-Bari'|The Originator
الْمُصَوِّرُ|Al-Musawwir|The Fashioner
الْغَفَّارُ|Al-Ghaffar|The Ever-Forgiving
الْقَهَّارُ|Al-Qahhar|The Subduer
الْوَهَّابُ|Al-Wahhab|The Bestower
الرَّزَّاقُ|Ar-Razzaq|The Provider
الْفَتَّاحُ|Al-Fattah|The Opener
الْعَلِيمُ|Al-'Alim|The All-Knowing
الْقَابِضُ|Al-Qabid|The Withholder
الْبَاسِطُ|Al-Basit|The Expander
الْخَافِضُ|Al-Khafid|The One who lowers
الرَّافِعُ|Ar-Rafi'|The One who raises
الْمُعِزُّ|Al-Mu'izz|The Giver of honour
الْمُذِلُّ|Al-Mudhill|The One who humbles
السَّمِيعُ|As-Sami'|The All-Hearing
الْبَصِيرُ|Al-Basir|The All-Seeing
الْحَكَمُ|Al-Hakam|The Judge
الْعَدْلُ|Al-'Adl|The Utterly Just
اللَّطِيفُ|Al-Latif|The Subtle and Kind
الْخَبِيرُ|Al-Khabir|The All-Aware
الْحَلِيمُ|Al-Halim|The Forbearing
الْعَظِيمُ|Al-'Azim|The Magnificent
الْغَفُورُ|Al-Ghafur|The Great Forgiver
الشَّكُورُ|Ash-Shakur|The Appreciative
الْعَلِيُّ|Al-'Ali|The Most High
الْكَبِيرُ|Al-Kabir|The Most Great
الْحَفِيظُ|Al-Hafiz|The Preserver
الْمُقِيتُ|Al-Muqit|The Sustainer
الْحَسِيبُ|Al-Hasib|The Reckoner
الْجَلِيلُ|Al-Jalil|The Majestic
الْكَرِيمُ|Al-Karim|The Most Generous
الرَّقِيبُ|Ar-Raqib|The Watchful
الْمُجِيبُ|Al-Mujib|The One who answers
الْوَاسِعُ|Al-Wasi'|The All-Encompassing
الْحَكِيمُ|Al-Hakim|The All-Wise
الْوَدُودُ|Al-Wadud|The Most Loving
الْمَجِيدُ|Al-Majid|The Most Glorious
الْبَاعِثُ|Al-Ba'ith|The Resurrector
الشَّهِيدُ|Ash-Shahid|The Witness
الْحَقُّ|Al-Haqq|The Truth
الْوَكِيلُ|Al-Wakil|The Trustee
الْقَوِيُّ|Al-Qawiyy|The All-Strong
الْمَتِينُ|Al-Matin|The Firm
الْوَلِيُّ|Al-Waliyy|The Protecting Friend
الْحَمِيدُ|Al-Hamid|The Praiseworthy
الْمُحْصِي|Al-Muhsi|The One who counts all
الْمُبْدِئُ|Al-Mubdi'|The Beginner of creation
الْمُعِيدُ|Al-Mu'id|The Restorer
الْمُحْيِي|Al-Muhyi|The Giver of life
الْمُمِيتُ|Al-Mumit|The Bringer of death
الْحَيُّ|Al-Hayy|The Ever-Living
الْقَيُّومُ|Al-Qayyum|The Sustainer of all
الْوَاجِدُ|Al-Wajid|The Finder
الْمَاجِدُ|Al-Majid|The Noble
الْوَاحِدُ|Al-Wahid|The One
الْأَحَدُ|Al-Ahad|The Unique
الصَّمَدُ|As-Samad|The Eternal Refuge
الْقَادِرُ|Al-Qadir|The All-Able
الْمُقْتَدِرُ|Al-Muqtadir|The All-Powerful
الْمُقَدِّمُ|Al-Muqaddim|The One who brings forward
الْمُؤَخِّرُ|Al-Mu'akhkhir|The One who delays
الْأَوَّلُ|Al-Awwal|The First
الْآخِرُ|Al-Akhir|The Last
الظَّاهِرُ|Az-Zahir|The Manifest
الْبَاطِنُ|Al-Batin|The Hidden
الْوَالِي|Al-Wali|The Governor
الْمُتَعَالِي|Al-Muta'ali|The Exalted
الْبَرُّ|Al-Barr|The Source of goodness
التَّوَّابُ|At-Tawwab|The Accepter of repentance
الْمُنْتَقِمُ|Al-Muntaqim|The Avenger
الْعَفُوُّ|Al-'Afuww|The Pardoner
الرَّءُوفُ|Ar-Ra'uf|The Most Kind
مَالِكُ الْمُلْكِ|Malik-ul-Mulk|Owner of all sovereignty
ذُو الْجَلَالِ وَالْإِكْرَامِ|Dhul-Jalali wal-Ikram|Lord of Majesty and Honour
الْمُقْسِطُ|Al-Muqsit|The Equitable
الْجَامِعُ|Al-Jami'|The Gatherer
الْغَنِيُّ|Al-Ghaniyy|The Self-Sufficient
الْمُغْنِي|Al-Mughni|The Enricher
الْمَانِعُ|Al-Mani'|The Preventer
الضَّارُّ|Ad-Darr|The One who allows harm
النَّافِعُ|An-Nafi'|The Giver of benefit
النُّورُ|An-Nur|The Light
الْهَادِي|Al-Hadi|The Guide
الْبَدِيعُ|Al-Badi'|The Incomparable Originator
الْبَاقِي|Al-Baqi|The Everlasting
الْوَارِثُ|Al-Warith|The Inheritor
الرَّشِيدُ|Ar-Rashid|The Guide to the right way
الصَّبُورُ|As-Sabur|The Most Patient`.split('\n');
  NAMES.forEach((line, i) => {
    const [arabic, sound, meaning] = line.split('|');
    const card = make('div', 'name-card'), word = make('strong', null, arabic);
    word.dir = 'rtl'; word.lang = 'ar';
    card.append(make('small', null, String(i + 1)), word, make('b', null, sound), make('span', null, meaning));
    $('#names-list').append(card);
  });

  /* ---------- Zakat ---------- */
  const form = $('#zakat-form'), out = $('#zakat-result');
  const money = n => n.toLocaleString('en', { maximumFractionDigits: 2 });
  function zakat() {
    const v = name => Math.max(0, Number(form.elements[name].value) || 0);
    const basis = form.elements.basis.value, grams = basis === 'gold' ? 85 : 595, price = v(basis + 'Price');
    const total = v('cash') + v('gold') * v('goldPrice') + v('silver') * v('silverPrice') + v('goods') + v('owed') - v('debts');
    out.replaceChildren();
    if (!price) return out.append(make('p', null, 'Enter today’s ' + basis + ' price per gram to see the result.'));
    if ((v('gold') && !v('goldPrice')) || (v('silver') && !v('silverPrice'))) return out.append(make('p', null, 'Enter the price for the ' + (v('gold') && !v('goldPrice') ? 'gold' : 'silver') + ' you have.'));
    const nisab = grams * price, due = total >= nisab;
    out.append(make('small', null, due ? 'Zakat due (2.5%)' : 'No Zakat due'), make('strong', null, due ? money(total * 0.025) : '0'),
      make('p', null, 'Your wealth after debts: ' + money(Math.max(0, total)) + '. Nisab (' + grams + ' g of ' + basis + '): ' + money(nisab) + '.'));
  }
  form.addEventListener('input', zakat);
  form.addEventListener('submit', e => e.preventDefault());
  zakat();
})();
