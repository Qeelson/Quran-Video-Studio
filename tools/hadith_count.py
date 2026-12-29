"""Count HadeethEnc hadiths attributed to al-Bukhari and/or Muslim only."""
import json, re, time, collections, urllib.request
from concurrent.futures import ThreadPoolExecutor

API = 'https://hadeethenc.com/api/v1'

def get(path):
    for attempt in range(5):
        try:
            req = urllib.request.Request(API + path, headers={'User-Agent': 'QuranStudio-count/1.0'})
            with urllib.request.urlopen(req, timeout=40) as r:
                return json.load(r)
        except Exception as e:
            error = e
            time.sleep(2 * (attempt + 1))
    print('FAILED', path, error)
    return None

def norm(s):
    s = re.sub('[\u064B-\u0652\u0640]', '', s or '')
    s = s.replace('أ', 'ا').replace('إ', 'ا')
    return re.sub(r'[\s\[\]\(\)\.،]+', ' ', s).strip()

# Only these exact attributions count; anything else is left out and reported.
ACCEPT = {norm(k): v for k, v in {
    'متفق عليه': 'both', 'رواه البخاري ومسلم': 'both', 'رواه البخاري و مسلم': 'both',
    'رواه البخاري': 'bukhari', 'رواه مسلم': 'muslim'}.items()}

roots = get('/categories/roots/?language=en')
topics = collections.defaultdict(list)
for c in roots:
    page = 1
    while True:
        r = get(f"/hadeeths/list/?language=en&category_id={c['id']}&page={page}&per_page=100")
        if not r or not r.get('data'):
            break
        for h in r['data']:
            topics[h['id']].append(c['title'])
        if page >= int(r['meta']['last_page']):
            break
        page += 1
print('unique hadiths listed:', len(topics))

with ThreadPoolExecutor(6) as pool:
    details = list(pool.map(lambda i: get(f'/hadeeths/one/?id={i}&language=en'), list(topics)))

kept, other, missing = [], collections.Counter(), 0
for d in details:
    if not d:
        continue
    source = ACCEPT.get(norm(d.get('attribution_ar')))
    if not source:
        other[d.get('attribution_ar') or '(none)'] += 1
        continue
    if not all((d.get(k) or '').strip() for k in ('hadeeth', 'hadeeth_ar', 'explanation', 'title')):
        missing += 1
        continue
    kept.append({'id': d['id'], 'source': source, 'grade': d.get('grade'), 'topics': topics[d['id']],
                 'title': d['title'], 'words': len(d['hadeeth'].split()), 'categories': d.get('categories') or [],
                 'ar': d['hadeeth_ar'], 'en': d['hadeeth'], 'ex': d['explanation']})

print('details fetched:', sum(1 for d in details if d), 'of', len(topics))
print('KEPT (Bukhari/Muslim only, complete):', len(kept))
print('incomplete, left out:', missing)
print('by source:', dict(collections.Counter(k['source'] for k in kept)))
print('by grade:', dict(collections.Counter(k['grade'] for k in kept)))
for c in roots:
    inside = [k for k in kept if c['title'] in k['topics']]
    print(f"TOPIC {c['title']}: {len(inside)} (short, under 80 words: {sum(k['words'] < 80 for k in inside)})")
print('left-out attributions, most common:')
for a, n in other.most_common(25):
    print('  ', n, a)

import os, shutil
cats = {str(c['id']): c for c in get('/categories/list/?language=en')}
def chain(i):
    out = []
    while i and str(i) in cats and str(i) not in out:
        out.insert(0, str(i)); i = cats[str(i)].get('parent_id')
    return out
# Reports that name the Prophet come first; within each group, shortest first.
prophet = re.compile('ﷺ|رسول الله|النبي|نبي الله')
kept.sort(key=lambda k: (0 if prophet.search(norm(k['ar'])) else 1, k['words'], int(k['id'])))
items, used = [], collections.defaultdict(set)
shutil.rmtree('data/hadith', ignore_errors=True); os.makedirs('data/hadith')
for n in range(0, len(kept), 100):
    part = {k['id']: {'ar': k['ar'], 'en': k['en'], 'ex': k['ex']} for k in kept[n:n+100]}
    json.dump(part, open(f'data/hadith/part-{n//100}.json', 'w'), ensure_ascii=False, separators=(',', ':'))
for n, k in enumerate(kept):
    tags = set()
    for c in k['categories']:
        path = chain(c)
        if path:
            tags.update(path[:2]); used[path[0]].update(path[1:2])
    items.append([k['id'], k['title'], k['source'], n // 100, sorted(tags, key=int)])
topics = [{'id': str(r['id']), 'title': r['title'],
           'subs': [{'id': s, 'title': cats[s]['title']} for s in sorted(used[str(r['id'])], key=int)]} for r in roots]
json.dump({'topics': topics, 'items': items}, open('data/hadith/index.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print('written', len(items), 'untagged', sum(not i[4] for i in items), 'subtopics', sum(len(t['subs']) for t in topics))

import runpy
runpy.run_path('tools/hadith_topics.py')
