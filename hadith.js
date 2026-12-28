// Hadith from al-Bukhari and Muslim, by topic. Text from HadeethEnc.com, unchanged (see tools/hadith_count.py).
(() => {
  const $ = s => document.querySelector(s);
  const view = $('#hadith-view'), body = $('#hadith-body'), search = $('#hadith-search'), backButton = $('#hadith-back');
  const SAVED = 'quranStudioHadithSaved', PAGE = 30;
  const SOURCES = { both: 'Al-Bukhari and Muslim', bukhari: 'Al-Bukhari', muslim: 'Muslim' };
  // Short, everyday English for the topic names. The hadith text itself is never changed.
  const NAMES = {"1": "Quran", "2": "Following the Sunnah", "3": "Faith", "4": "Worship and daily rules", "5": "Good character", "6": "Calling others to good", "7": "The Prophet’s life and history", "8": "How the Quran came down", "9": "Reading the Quran well", "10": "Meaning of verses", "11": "About the Quran", "12": "Rewards of the Quran", "44": "About the Sunnah", "59": "Belief in Allah", "60": "Belief in the angels", "61": "Belief in Allah’s books", "62": "Belief in the messengers", "63": "The Last Day", "64": "Allah’s plan (Qadar)", "65": "Believer and unbeliever", "66": "The Companions", "67": "The Prophet’s family", "68": "Who we support", "69": "Staying with the community", "71": "Different groups", "121": "Acts of worship", "122": "Money and trade", "123": "Duties", "124": "Marriage and family", "125": "Healing", "126": "Food and drink", "127": "Crimes", "128": "Punishments", "129": "Judging", "132": "Basic rules of Islamic law", "265": "Good deeds and their rewards", "266": "Good manners", "267": "Islamic etiquette", "268": "Du’a and dhikr", "269": "Softening the heart", "325": "Inviting to Islam", "326": "Encouraging good, stopping wrong", "327": "Leadership", "367": "Life of the Prophet", "368": "History"};
  const name = topic => NAMES[topic.id] || topic.title;
  // In titles only, the long blessings are written in their short forms.
  const short = title => title.replace(/\s*\((?:may Allah[’']s peace and blessings be upon him|peace and blessings (?:of Allah )?be upon him)\)/gi, ' ﷺ').replace(/\s*\(may Allah be pleased with (?:him|her|them)(?: and (?:his|her) (?:father|mother))?\)/gi, '').trim();
  let easy = null, simple = new Map();
  let data = null, byId = new Map(), trail = [{ kind: 'home' }], full = null;
  const parts = {};

  const saved = () => { try { return JSON.parse(localStorage.getItem(SAVED) || '[]'); } catch (e) { return []; } };
  const make = (tag, className, text) => { const el = document.createElement(tag); if (className) el.className = className; if (text != null) el.textContent = text; return el; };
  const fetchJson = async file => { const r = await fetch('./data/hadith/' + file); if (!r.ok) throw new Error(file); return r.json(); };
  const part = n => parts[n] || (parts[n] = fetchJson('part-' + n + '.json').catch(e => { delete parts[n]; throw e; }));
  const plain = s => s.toLowerCase().replace(/[\u0610-\u061a\u064b-\u065f\u0670\u0640]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/[’'ʿ]/g, '');

  async function load() {
    if (data) return;
    data = await fetchJson('index.json');
    data.items.forEach(item => byId.set(item[0], item));
    try {
      const r = await fetch('./data/seventy.json');
      if (r.ok) { easy = (await r.json()).groups; easy.forEach(group => group.items.forEach(([id, title]) => simple.set(id, title))); }
    } catch (e) {}
    // Fetch the rest quietly, so the website can show them without internet later.
    const count = Math.max(...data.items.map(i => i[3])) + 1;
    (async () => { for (let n = 0; n < count; n++) await part(n).catch(() => {}); })();
  }

  const inTopic = id => data.items.filter(item => item[4].includes(id));
  const push = screen => { trail.push(screen); search.value = ''; render(); window.scrollTo(0, 0); };

  function row(title, note, open) {
    const b = make('button', 'surah-item hadith-row');
    b.type = 'button';
    const words = make('span', 'hadith-row-text');
    words.append(make('b', null, title));
    if (note) words.append(make('small', null, note));
    b.append(words);
    b.addEventListener('click', open);
    return b;
  }

  function list(items, screen) {
    const shown = items.slice(0, screen.count || PAGE);
    shown.forEach(item => body.append(row(simple.get(item[0]) || short(item[1]), SOURCES[item[2]], () => push({ kind: 'one', id: item[0], set: items.map(i => i[0]) }))));
    if (items.length > shown.length) {
      const more = make('button', 'secondary hadith-more', 'Show more (' + (items.length - shown.length) + ' left)');
      more.type = 'button';
      more.addEventListener('click', () => { screen.count = shown.length + PAGE; const y = window.scrollY; render(); window.scrollTo(0, y); });
      body.append(more);
    }
  }

  function home() {
    const bar = make('button', 'secondary hadith-saved', '☆ Saved hadiths (' + saved().filter(id => byId.has(id)).length + ')');
    bar.type = 'button';
    bar.addEventListener('click', () => push({ kind: 'saved' }));
    body.append(bar);
    if (easy) {
      const first = row('70 Easy Hadiths', 'Short lessons in plain words. Start here.', () => push({ kind: 'easy' }));
      first.classList.add('hadith-easy');
      body.append(first, make('h3', 'section-title', 'All topics'));
    }
    data.topics.forEach(topic => body.append(row(name(topic), inTopic(topic.id).length + ' hadiths', () =>
      push(topic.subs.length > 1 ? { kind: 'topic', topic } : { kind: 'list', id: topic.id, title: name(topic) }))));
    body.append(make('p', 'hadith-credit', data.items.length + ' hadiths from al-Bukhari and Muslim. Text and explanations: HadeethEnc.com'));
  }

  function topic(screen) {
    body.append(make('h3', 'section-title', name(screen.topic)));
    body.append(row('All in this topic', inTopic(screen.topic.id).length + ' hadiths', () => push({ kind: 'list', id: screen.topic.id, title: name(screen.topic) })));
    screen.topic.subs.forEach(sub => body.append(row(name(sub), inTopic(sub.id).length + ' hadiths', () => push({ kind: 'list', id: sub.id, title: name(sub) }))));
  }

  function seventy() {
    body.append(make('h3', 'section-title', '70 Easy Hadiths'));
    const all = easy.flatMap(group => group.items.map(i => i[0]));
    let number = 0;
    easy.forEach(group => {
      body.append(make('h4', 'hadith-group', group.title));
      group.items.forEach(([id, title]) => {
        const item = byId.get(id);
        number++;
        if (item) body.append(row(number + '. ' + title, SOURCES[item[2]], () => push({ kind: 'one', id, set: all })));
      });
    });
  }

  async function one(screen) {
    const item = byId.get(screen.id);
    const text = (await part(item[3]))[screen.id];
    if (trail[trail.length - 1] !== screen) return;
    const card = make('article', 'panel hadith-card');
    const head = make('div', 'hadith-head');
    head.append(make('span', 'eyebrow', SOURCES[item[2]]));
    const save = make('button', 'hadith-icon'), share = make('button', 'hadith-icon', '⤴');
    save.type = share.type = 'button';
    const mark = () => { const on = saved().includes(screen.id); save.textContent = on ? '★' : '☆'; save.setAttribute('aria-pressed', String(on)); save.setAttribute('aria-label', on ? 'Remove from saved' : 'Save this hadith'); };
    save.addEventListener('click', () => {
      const now = saved();
      try { localStorage.setItem(SAVED, JSON.stringify(now.includes(screen.id) ? now.filter(id => id !== screen.id) : [screen.id, ...now])); } catch (e) {}
      mark();
    });
    share.setAttribute('aria-label', 'Share this hadith');
    const arabic = make('p', 'hadith-ar', text.ar), english = make('p', 'hadith-en', text.en);
    arabic.dir = 'rtl'; arabic.lang = 'ar';
    share.addEventListener('click', () => window.QuranShare?.(arabic, english, 'Hadith · ' + SOURCES[item[2]]));
    mark();
    head.append(save, share);
    const why = make('details', 'hadith-why');
    why.append(make('summary', null, 'Explanation'), make('p', null, text.ex));
    card.append(head, make('h3', null, simple.get(screen.id) || short(item[1])), arabic, english, why, make('p', 'hadith-credit', 'Source: HadeethEnc.com'));
    const video = make('button', 'secondary hadith-more', 'Make video');
    video.type = 'button';
    video.addEventListener('click', () => window.QuranHadithVideo?.open(screen.id));
    body.append(card, video);
    const at = screen.set.indexOf(screen.id), steps = make('div', 'hadith-steps');
    [['← Previous', -1], ['Next →', 1]].forEach(([label, by]) => {
      const b = make('button', 'secondary', label);
      b.type = 'button'; b.disabled = !screen.set[at + by];
      b.addEventListener('click', () => { screen.id = screen.set[at + by]; render(); window.scrollTo(0, 0); });
      steps.append(b);
    });
    body.append(steps);
  }

  async function fullText() {
    if (full) return full;
    const count = Math.max(...data.items.map(i => i[3])) + 1;
    const all = await Promise.all(Array.from({ length: count }, (_, n) => part(n)));
    const index = new Map();
    data.items.forEach(item => { const t = all[item[3]][item[0]]; index.set(item[0], plain((simple.get(item[0]) || '') + ' ' + item[1] + ' ' + t.en + ' ' + t.ar)); });
    return (full = index);
  }
  let searching = 0;
  async function results(query) {
    const run = ++searching;
    const words = plain(query).split(/\s+/).filter(Boolean);
    body.replaceChildren(make('p', 'hadith-credit', 'Searching…'));
    await fullText();
    if (run !== searching) return;
    const found = data.items.filter(item => words.every(w => full.get(item[0]).includes(w)));
    body.replaceChildren(make('p', 'hadith-credit', found.length ? found.length + ' found' : 'No hadith matches that search.'));
    list(found, { count: PAGE * 2 });
  }

  async function render() {
    searching++;
    const screen = trail[trail.length - 1];
    backButton.hidden = trail.length < 2 && !search.value;
    try {
      if (!data) { body.replaceChildren(make('p', 'hadith-credit', 'Loading…')); await load(); }
      if (search.value.trim()) { backButton.hidden = false; return await results(search.value.trim()); }
      body.replaceChildren();
      if (screen.kind === 'home') home();
      else if (screen.kind === 'topic') topic(screen);
      else if (screen.kind === 'easy') seventy();
      else if (screen.kind === 'list') { body.append(make('h3', 'section-title', screen.title)); list(inTopic(screen.id), screen); }
      else if (screen.kind === 'saved') {
        const items = saved().map(id => byId.get(id)).filter(Boolean);
        body.append(make('h3', 'section-title', 'Saved hadiths'));
        if (!items.length) body.append(make('p', 'hadith-credit', 'Tap ☆ on a hadith to keep it here.'));
        list(items, screen);
      } else await one(screen);
    } catch (e) {
      body.replaceChildren(make('p', 'hadith-credit', 'The hadiths could not be loaded. Check your connection and open this page again.'));
    }
  }

  let timer = 0;
  search.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(render, 250); });
  backButton.addEventListener('click', () => {
    if (search.value) search.value = '';
    else if (trail.length > 1) trail.pop();
    render(); window.scrollTo(0, 0);
  });
  window.QuranHadith = {
    async get(id) { await load(); const item = byId.get(id); return { item, text: (await part(item[3]))[id] }; },
    async topicList() { await load(); return data.topics.map(topic => ({ id: topic.id, title: name(topic) })); },
    title(item) { return simple.get(item[0]) || short(item[1]); },
    async find(query, topic) {
      await load();
      let items = topic === 'saved' ? saved().map(id => byId.get(id)).filter(Boolean) : topic ? inTopic(topic) : data.items;
      if (query) { const index = await fullText(), words = plain(query).split(/\s+/).filter(Boolean); items = items.filter(item => words.every(w => index.get(item[0]).includes(w))); }
      return items;
    },
    topics() { trail = [{ kind: 'home' }]; search.value = ''; render(); window.scrollTo(0, 0); },
    saved() { trail = [{ kind: 'home' }]; push({ kind: 'saved' }); },
    search() { window.scrollTo(0, 0); search.focus(); }
  };
  document.addEventListener('viewchange', e => { if (e.detail === 'hadith') render(); });
})();
